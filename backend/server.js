import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import connectDB from './config/db.js';

import authRoutes    from './routes/authRoutes.js';
import userRoutes    from './routes/userRoutes.js';
import productRoutes from './routes/productRoutes.js';
import orderRoutes   from './routes/orderRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import aiStockRoutes from './routes/aiStockRoutes.js';
import historyRoutes from './routes/historyRoutes.js';
import whatsappRoutes from './routes/whatsappRoutes.js';

dotenv.config();
connectDB();

const app = express();
app.use(cors());
// rawBody is kept so the WhatsApp webhook signature can be verified
app.use(express.json({ verify: (req, res, buf) => { req.rawBody = buf; } }));

app.use('/api/auth',     authRoutes);
app.use('/api/users',    userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders',   orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/stock-ai', aiStockRoutes);
app.use('/api/history',  historyRoutes);
app.use('/api/whatsapp', whatsappRoutes);

app.get('/', (req, res) => res.send('SPIMS API running'));
app.get('/api/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`SPIMS API listening on port ${PORT}`));
