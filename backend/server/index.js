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
// import CSV wysyła cały plik w jednym zapytaniu, więc ma większy limit niż reszta
app.use('/api/items/import', express.json({ limit: '1mb' }))
app.use(express.json({ limit: '10kb' }))

// --- ROUTING ---
// Trasy i dokumentacja: /api/docs (Swagger UI) i /api/openapi.json
await setupApi(app)

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Nie znaleziono endpointu API.' })
})

// Błędy, których nie złapały trasy (np. zły JSON albo za duże zapytanie).
// Express rozpoznaje taki handler po 4 parametrach, więc _next musi zostać, chociaż go nie używamy.
app.use((err, req, res, _next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Nieprawidłowy format danych (JSON).' })
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Za dużo danych w zapytaniu.' })
  }
  console.error('SERVER ERROR:', err)
  res.status(500).json({ error: 'Błąd serwera.' })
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