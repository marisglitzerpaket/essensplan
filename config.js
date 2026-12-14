// Zugangsdaten zu deiner Supabase-Datenbank.
// Leer lassen = Demo-Modus (Daten bleiben nur auf diesem Gerät).
// Zu finden in Supabase unter: Project Settings → API.
// Der "anon public" Schlüssel darf öffentlich sein; geschützt wird über die Regeln in supabase/schema.sql.
window.ESSEN_CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  // Eltern-Konto in Supabase (keine echte Adresse nötig). Passwort dort: Essensplan-<4-stelliger Code>
  elternEmail: 'eltern@example.com'
};
