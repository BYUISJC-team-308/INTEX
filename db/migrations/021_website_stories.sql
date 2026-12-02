BEGIN;

CREATE TABLE website_story (
  story_id uuid PRIMARY KEY,
  owner_staff_id integer NOT NULL REFERENCES staff_user(staff_user_id),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  draft jsonb CHECK (jsonb_typeof(draft) = 'object'),
  published jsonb CHECK (jsonb_typeof(published) = 'object'),
  published_at timestamptz,
  CHECK (draft IS NOT NULL OR published IS NOT NULL),
  CHECK ((published IS NULL) = (published_at IS NULL))
);

CREATE INDEX website_story_publication_idx ON website_story (published_at DESC, story_id)
  WHERE published IS NOT NULL;
CREATE INDEX website_story_owner_idx ON website_story (owner_staff_id)
  WHERE draft IS NOT NULL AND published IS NULL;

COMMIT;
