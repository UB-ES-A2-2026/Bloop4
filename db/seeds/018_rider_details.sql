-- Seeds · 018 · Fitxa dels dos riders d'exemple i un compte verificat per donar-lo d'alta com a
-- repartidor des del panell (US-24). Mateixa contrasenya de desenvolupament: Bloop4-dev-2026

INSERT INTO rider_details (user_id, full_name, national_id, driving_license, address, weekly_hours, created_by) VALUES
  ('b0000000-0000-4000-8000-000000000004', 'Pau Rider', '12345678Z', 'B', 'Calle del Rider 1, 46001 Valencia', 40,
   'b0000000-0000-4000-8000-000000000005'),
  ('b0000000-0000-4000-8000-000000000006', 'Marta Rider', 'X1234567L', 'AM', 'Avenida Bici 2, 46002 Valencia', 20,
   'b0000000-0000-4000-8000-000000000005');

-- Compte de client verificat que encara no és repartidor.
INSERT INTO users (id, email, password_hash, full_name, status, email_verified_at)
SELECT 'b0000000-0000-4000-8000-000000000024', 'candidato@example.com', password_hash, 'Carlos Candidato', 'active', now()
FROM users WHERE id = 'b0000000-0000-4000-8000-000000000004';
INSERT INTO user_roles (user_id, role) VALUES ('b0000000-0000-4000-8000-000000000024', 'customer');
INSERT INTO terms_consents (user_id, terms_version) VALUES ('b0000000-0000-4000-8000-000000000024', '2026-10');
