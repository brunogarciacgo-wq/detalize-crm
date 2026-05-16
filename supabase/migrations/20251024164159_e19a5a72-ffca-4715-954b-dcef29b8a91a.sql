-- Update Polimento Grátis reward points to 900
UPDATE loyalty_rewards 
SET points_required = 900 
WHERE name = 'Polimento Grátis';