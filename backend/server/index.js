import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import './config.js'
import { sequelize } from './db.js'
import './models/index.js'
import { setupApi } from './openapi.js'

const app = express()
const PORT = process.env.PORT || 4000

process.on('unhandledRejection', (err) => {
  console.error('UNHANDLED:', err)
})

app.set('trust proxy', 1)

app.use(helmet())
app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  credentials: true,
}))
app.use(express.json({ limit: '10kb' }))

// --- ROUTING ---
// Trasy i dokumentacja: /api/docs (Swagger UI) i /api/openapi.json
await setupApi(app)

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Nie znaleziono endpointu API.' })
})

startServer()

async function startServer() {
  try {
    await sequelize.authenticate()
    app.listen(PORT, () => {
      console.log(`API działa na porcie ${PORT}`)
    })
  } catch (err) {
    console.error('Błąd połączenia z bazą danych:', err)
    process.exit(1)
  }
}