BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '15s';

CREATE FUNCTION public.format_project_code(
    p_number bigint
)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
AS $$
    SELECT 'SR' || lpad(
        p_number::text,
        GREATEST(4, LENGTH(p_number::text)),
        '0'
    );
$$;

ALTER TABLE public."Project"
ALTER COLUMN "code"
SET DEFAULT public.format_project_code(
    nextval('public.project_code_seq'::regclass)
);

COMMIT;