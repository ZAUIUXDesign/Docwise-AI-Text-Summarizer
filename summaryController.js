const db = require('../db');
const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = process.env.GEMINI_API_KEY ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY) : null;

// Simple local extractive summarizer as a fallback
const localSummarize = (text, detailLevel = 'concise') => {
    if (!text) return "No content to summarize.";
    const sentences = text.split(/[.!?]+\s/).filter(s => s.trim().length > 15);
    if (sentences.length === 0) return text.slice(0, 100) + "...";
    
    // Take more sentences if detailed mode is requested
    const count = detailLevel === 'detailed' ? Math.min(6, sentences.length) : 2;
    const points = sentences.slice(0, count).map(s => `• ${s.trim()}`).join('\n');
    return `Summary (${detailLevel === 'detailed' ? 'Detailed' : 'Short'}):\n${points}`;
};


exports.getAllSummaries = async (req, res, next) => {
    try {
        const result = await db.query(
            'SELECT * FROM summaries WHERE user_id = $1 ORDER BY created_at DESC',
            [req.user.id]
        );
        res.json(result.rows);
    } catch (err) {
        next(err);
    }
};

exports.saveSummary = async (req, res, next) => {
    const { title, text, mode, original_text } = req.body;
    try {
        const result = await db.query(
            'INSERT INTO summaries (user_id, title, text, mode, original_text) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [req.user.id, title, text, mode, original_text]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        next(err);
    }
};

exports.deleteSummary = async (req, res, next) => {
    try {
        const result = await db.query(
            'DELETE FROM summaries WHERE id = $1 AND user_id = $2', 
            [req.params.id, req.user.id]
        );
        
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Summary not found or unauthorized' });
        }
        
        res.json({ message: 'Deleted successfully' });
    } catch (err) {
        next(err);
    }
};

exports.summarize = async (req, res, next) => {
    let textToSummarize = req.body.text;
    let mode = 'text';
    const detailLevel = req.body.detailLevel || 'concise';

    try {
        if (req.file) {
            const pdf = require('pdf-parse');
            const data = await pdf(req.file.buffer);
            textToSummarize = data.text;
            mode = 'upload';
        }

        if (!textToSummarize) {
            return res.status(400).json({ error: 'No text or file provided for summarization.' });
        }

        let summaryText = "";

        if (genAI) {
            // Use Gemini (Free Tier)
            const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
            
            let prompt = "";
            if (detailLevel === 'detailed') {
                prompt = `Provide a comprehensive, detailed, and structured summary of the following document. 
                Include:
                1. A brief overview.
                2. Key themes and main arguments.
                3. Significant supporting details.
                4. A concluding summary of the main takeaway.
                
                Use professional, clear language and ensure no vital information is missed while maintaining readability:\n\n${textToSummarize}`;
            } else {
                prompt = `Summarize the following document in simple words and short terms. Be extremely concise and easy to understand (maximum 3-4 bullet points):\n\n${textToSummarize}`;
            }

            const result = await model.generateContent(prompt);
            summaryText = result.response.text();
        } else {
            // Fallback to Local Summarizer
            console.log('Using Local Fallback Summarizer');
            summaryText = localSummarize(textToSummarize, detailLevel);
        }

        // Save to DB
        const saveResult = await db.query(
            'INSERT INTO summaries (user_id, title, original_text, text, mode) VALUES ($1, $2, $3, $4, $5) RETURNING id',
            [req.user.id, req.body.title || 'Untitled', textToSummarize, summaryText, mode]
        );

        res.json({
            id: saveResult.rows[0].id,
            summary: summaryText,
            original_text: textToSummarize
        });
    } catch (err) {
        console.error('Summarization Error:', err);
        
        // Final fallback to local summarizer if possible
        try {
            if (textToSummarize) {
                const summaryText = localSummarize(textToSummarize, detailLevel);
                const saveResult = await db.query(
                    'INSERT INTO summaries (user_id, title, original_text, text, mode) VALUES ($1, $2, $3, $4, $5) RETURNING id',
                    [req.user.id, req.body.title || 'Title', textToSummarize, summaryText, mode]
                );
                return res.json({
                    id: saveResult.rows[0].id,
                    summary: summaryText,
                    original_text: textToSummarize,
                    note: "Note: Used local fallback due to error."
                });
            }
        } catch (dbErr) {
            console.error('Fallback failed:', dbErr);
        }

        const errorMessage = err.message || 'Summarization failed.';
        res.status(500).json({ error: `${errorMessage} Please check your AI account balance or API key.` });
    }
};
