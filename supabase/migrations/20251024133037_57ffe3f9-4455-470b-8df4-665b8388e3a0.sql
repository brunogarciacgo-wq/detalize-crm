-- Update loyalty rewards points with correct names
UPDATE loyalty_rewards 
SET points_required = 500 
WHERE name = 'Desconto 50%';

UPDATE loyalty_rewards 
SET points_required = 300 
WHERE name = 'Lavagem Grátis';