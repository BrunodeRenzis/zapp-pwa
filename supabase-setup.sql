-- =============================================================================
-- ZAPP — Script de configuración Supabase
-- Ejecutar completo en: Dashboard → SQL Editor → New query → Run
-- =============================================================================


-- ─── 1. COLUMNA DNI (agregar a profiles) ─────────────────────────────────────

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS dni varchar;


-- ─── 2. HABILITAR ROW LEVEL SECURITY ─────────────────────────────────────────

ALTER TABLE profiles                ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_quotes              ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations           ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages                ENABLE ROW LEVEL SECURITY;
ALTER TABLE professional_services   ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_categories      ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews                 ENABLE ROW LEVEL SECURITY;


-- ─── 3. POLICIES — profiles ───────────────────────────────────────────────────

-- Cualquier usuario autenticado puede leer perfiles (necesario para mostrar nombres, ratings)
CREATE POLICY "profiles: leer autenticados"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

-- Cada usuario solo crea su propio perfil (id = auth.uid)
CREATE POLICY "profiles: crear propio"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Cada usuario solo actualiza su propio perfil
CREATE POLICY "profiles: actualizar propio"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);


-- ─── 4. POLICIES — service_categories ────────────────────────────────────────

-- Lectura pública (se necesita en registro y creación de trabajos)
CREATE POLICY "categories: lectura publica"
  ON service_categories FOR SELECT
  USING (true);


-- ─── 5. POLICIES — jobs ───────────────────────────────────────────────────────

-- Todos los autenticados pueden leer trabajos (profesionales ven el feed)
CREATE POLICY "jobs: leer autenticados"
  ON jobs FOR SELECT
  TO authenticated
  USING (true);

-- Solo el cliente dueño puede publicar
CREATE POLICY "jobs: insertar cliente"
  ON jobs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = client_id);

-- Solo el cliente dueño puede actualizar (cancelar, seleccionar profesional, etc.)
CREATE POLICY "jobs: actualizar cliente"
  ON jobs FOR UPDATE
  TO authenticated
  USING (auth.uid() = client_id);


-- ─── 6. POLICIES — job_quotes ─────────────────────────────────────────────────

-- El profesional que cotizó y el cliente del trabajo pueden leer los presupuestos
CREATE POLICY "quotes: leer participantes"
  ON job_quotes FOR SELECT
  TO authenticated
  USING (
    auth.uid() = professional_id
    OR auth.uid() IN (SELECT client_id FROM jobs WHERE id = job_id)
  );

-- Solo el profesional autenticado puede enviar su presupuesto
CREATE POLICY "quotes: insertar profesional"
  ON job_quotes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = professional_id);

-- El profesional puede actualizar su presupuesto; el cliente puede cambiar el estado (aceptar/rechazar)
CREATE POLICY "quotes: actualizar participantes"
  ON job_quotes FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = professional_id
    OR auth.uid() IN (SELECT client_id FROM jobs WHERE id = job_id)
  );


-- ─── 7. POLICIES — conversations ─────────────────────────────────────────────

-- Solo los dos participantes pueden ver la conversación
CREATE POLICY "conversations: leer participantes"
  ON conversations FOR SELECT
  TO authenticated
  USING (auth.uid() = client_id OR auth.uid() = professional_id);

-- El cliente crea la conversación al aceptar un presupuesto
CREATE POLICY "conversations: insertar cliente"
  ON conversations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = client_id);


-- ─── 8. POLICIES — messages ───────────────────────────────────────────────────

-- Solo los participantes de la conversación pueden leer mensajes
CREATE POLICY "messages: leer participantes"
  ON messages FOR SELECT
  TO authenticated
  USING (
    auth.uid() IN (
      SELECT client_id       FROM conversations WHERE id = conversation_id
      UNION ALL
      SELECT professional_id FROM conversations WHERE id = conversation_id
    )
  );

-- Solo participantes pueden enviar mensajes (y el sender debe ser el autenticado)
CREATE POLICY "messages: insertar participantes"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND auth.uid() IN (
      SELECT client_id       FROM conversations WHERE id = conversation_id
      UNION ALL
      SELECT professional_id FROM conversations WHERE id = conversation_id
    )
  );

-- Participantes pueden marcar como leídos
CREATE POLICY "messages: actualizar leido"
  ON messages FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IN (
      SELECT client_id       FROM conversations WHERE id = conversation_id
      UNION ALL
      SELECT professional_id FROM conversations WHERE id = conversation_id
    )
  );


-- ─── 9. POLICIES — professional_services ─────────────────────────────────────

-- Todos los autenticados pueden leer (para matching de trabajos por categoría)
CREATE POLICY "prof_services: leer autenticados"
  ON professional_services FOR SELECT
  TO authenticated
  USING (true);

-- El profesional gestiona sus propios rubros
CREATE POLICY "prof_services: insertar propio"
  ON professional_services FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = professional_id);

CREATE POLICY "prof_services: eliminar propio"
  ON professional_services FOR DELETE
  TO authenticated
  USING (auth.uid() = professional_id);


-- ─── 10. POLICIES — reviews ──────────────────────────────────────────────────

CREATE POLICY "reviews: leer todos"
  ON reviews FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "reviews: insertar propio"
  ON reviews FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reviewer_id);


-- ─── 11. REALTIME — habilitar para mensajes del chat ─────────────────────────

-- Agrega la tabla messages a la publicación de Supabase Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE messages;


-- ─── 12. STORAGE — bucket avatars ────────────────────────────────────────────

-- Crea el bucket público para fotos de perfil (máx 5MB, solo imágenes)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Lectura pública de avatares
CREATE POLICY "avatars: lectura publica"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

-- Cada usuario solo puede subir en su propia carpeta (/{user_id}/avatar.ext)
CREATE POLICY "avatars: subir propio"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Actualizar propio avatar
CREATE POLICY "avatars: actualizar propio"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Eliminar propio avatar
CREATE POLICY "avatars: eliminar propio"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
