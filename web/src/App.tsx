import React, { useEffect } from 'react'
import { supabase } from './lib/supabase' // <- este import apunta al archivo que creaste

export default function App() {
  useEffect(() => {
    // prueba básica: intenta obtener la sesión (ping)
    supabase.auth.getSession()
      .then(res => console.log('Supabase ping ok', res))
      .catch(err => console.error('Supabase ping error', err))
  }, [])

  return (
    <div className="page">
      <header className="hero">
        <div className="brand">
          <div className="logo">CrickTop</div>
          <h1>Bienvenido a CrickTop</h1>
          <p className="lead">Web minimal - scaffolding Day-1</p>
        </div>
      </header>

      <main className="container">
        <section>
          <h2>Estado Day-1</h2>
          <ul>
            <li>Repo inicializado - OK</li>
            <li>Supabase creado - OK</li>
            <li>Secrets añadidos - OK</li>
            <li>Scaffold web - en progreso (ahora)</li>
          </ul>
        </section>
      </main>

      <footer className="footer">© CrickTop — Day-1</footer>
    </div>
  )
}
