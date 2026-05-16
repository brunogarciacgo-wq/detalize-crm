-- Update loyalty rewards points
UPDATE loyalty_rewards 
SET points_required = 500 
WHERE name = 'Desconto de 50%';

UPDATE loyalty_rewards 
SET points_required = 300 
WHERE name = 'Lavagem Grátis';