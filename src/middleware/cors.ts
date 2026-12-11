import cors from 'cors';
import createError from 'http-errors';

const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '').split(',').map(origin => origin.trim()).filter(Boolean);
export const corsMiddleware = cors({
  origin(origin, callback) {
    // Same-origin requests and API clients such as curl may not send Origin.
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    callback(createError(403, 'Not allowed by CORS'));
  },
});
