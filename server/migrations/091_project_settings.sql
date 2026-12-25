-- Project settings: an icon (emoji) and standing instructions for every chat in the project.
ALTER TABLE projects ADD COLUMN icon TEXT;
ALTER TABLE projects ADD COLUMN instructions TEXT;
