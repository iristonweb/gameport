-- GAMEPORT D2: Align FK column types with users.id
-- Run this ONLY after confirming users.id actual type in DB:
--   SELECT column_name, data_type FROM information_schema.columns 
--   WHERE table_name = 'users' AND column_name = 'id';
-- Step 1: Check current types
DO $$
DECLARE
  users_id_type text;
BEGIN
  SELECT data_type INTO users_id_type 
  FROM information_schema.columns 
  WHERE table_name = 'users' AND column_name = 'id';
  RAISE NOTICE 'users.id type: %', users_id_type;
END $$;
-- Step 2: If users.id is uuid, convert child FK columns from text to uuid
-- (Adjust table/column names based on D2 step 2 output)
-- Example for shop_orders:
-- ALTER TABLE shop_orders ALTER COLUMN user_id TYPE uuid USING user_id::uuid;
-- ALTER TABLE transactions ALTER COLUMN user_id TYPE uuid USING user_id::uuid;
-- ALTER TABLE vote_history ALTER COLUMN user_id TYPE uuid USING user_id::uuid;
-- ALTER TABLE social_bonus_grants ALTER COLUMN user_id TYPE uuid USING user_id::uuid;
-- Step 3: OR if we decide to make users.id text instead:
-- ALTER TABLE users ALTER COLUMN id TYPE text USING id::text;
-- Then all text FK columns are compatible.
-- Step 4: Re-add FK constraints after type alignment
-- ALTER TABLE shop_orders ADD CONSTRAINT shop_orders_user_id_users_id_fk 
--   FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;