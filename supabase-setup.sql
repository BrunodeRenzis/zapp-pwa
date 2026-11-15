ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS dni varchar;


ALTER TABLE profiles                ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_quotes              ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations           ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages                ENABLE ROW LEVEL SECURITY;
ALTER TABLE professional_services   ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_categories      ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews                 ENABLE ROW LEVEL SECURITY;


CREATE POLICY "profiles: leer autenticados"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "profiles: crear propio"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles: actualizar propio"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);


CREATE POLICY "categories: lectura publica"
  ON service_categories FOR SELECT
  USING (true);


CREATE POLICY "jobs: leer autenticados"
  ON jobs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "jobs: insertar cliente"
  ON jobs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = client_id);

CREATE POLICY "jobs: actualizar cliente"
  ON jobs FOR UPDATE
  TO authenticated
  USING (auth.uid() = client_id);


CREATE POLICY "quotes: leer participantes"
  ON job_quotes FOR SELECT
  TO authenticated
  USING (
    auth.uid() = professional_id
    OR auth.uid() IN (SELECT client_id FROM jobs WHERE id = job_id)
  );

CREATE POLICY "quotes: insertar profesional"
  ON job_quotes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = professional_id);

CREATE POLICY "quotes: actualizar participantes"
  ON job_quotes FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = professional_id
    OR auth.uid() IN (SELECT client_id FROM jobs WHERE id = job_id)
  );


CREATE POLICY "conversations: leer participantes"
  ON conversations FOR SELECT
  TO authenticated
  USING (auth.uid() = client_id OR auth.uid() = professional_id);

CREATE POLICY "conversations: insertar cliente"
  ON conversations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = client_id);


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


CREATE POLICY "prof_services: leer autenticados"
  ON professional_services FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "prof_services: insertar propio"
  ON professional_services FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = professional_id);

CREATE POLICY "prof_services: eliminar propio"
  ON professional_services FOR DELETE
  TO authenticated
  USING (auth.uid() = professional_id);


CREATE POLICY "reviews: leer todos"
  ON reviews FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "reviews: insertar propio"
  ON reviews FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reviewer_id);


ALTER PUBLICATION supabase_realtime ADD TABLE messages;


INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "avatars: lectura publica"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars: subir propio"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "avatars: actualizar propio"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "avatars: eliminar propio"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
