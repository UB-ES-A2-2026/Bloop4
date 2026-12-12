-- 022 · Telèfon de contacte del lliurament (US-21).
-- El client pot deixar un telèfon amb l'adreça de l'esdeveniment perquè el rider el pugui trucar o
-- enviar-li un missatge si hi ha una incidència durant el lliurament o la recollida. És una dada
-- personal: només la veu el rider que té el servei assignat (riderContactRepository).
-- Només depèn del Sprint 1: es pot aplicar en qualsevol ordre amb les altres migracions del Sprint 3.

ALTER TABLE addresses
  -- Format E.164 sense espais: + opcional i de 9 a 15 xifres (p. ex. +34600111222).
  ADD COLUMN IF NOT EXISTS contact_phone text CHECK (contact_phone ~ '^\+?[0-9]{9,15}$');
