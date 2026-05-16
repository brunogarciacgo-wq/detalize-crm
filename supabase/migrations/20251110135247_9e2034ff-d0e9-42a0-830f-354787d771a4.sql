-- Add dark mode color columns to user_themes table
ALTER TABLE user_themes
ADD COLUMN dark_primary_color text DEFAULT '210 40% 98%',
ADD COLUMN dark_primary_foreground text DEFAULT '222.2 47.4% 11.2%',
ADD COLUMN dark_secondary_color text DEFAULT '217.2 32.6% 17.5%',
ADD COLUMN dark_secondary_foreground text DEFAULT '210 40% 98%',
ADD COLUMN dark_background_color text DEFAULT '222.2 84% 4.9%',
ADD COLUMN dark_foreground_color text DEFAULT '210 40% 98%';