CREATE SEQUENCE public.support_ticket_no_seq START 1001;

CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_no text NOT NULL UNIQUE DEFAULT ('TKT-' || lpad(nextval('public.support_ticket_no_seq')::text, 6, '0')),
  session_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  uid text NOT NULL,
  user_id uuid,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'closed')),
  topic text NOT NULL DEFAULT '',
  last_message text NOT NULL DEFAULT '',
  last_sender text NOT NULL DEFAULT 'user',
  last_message_at timestamptz NOT NULL DEFAULT now(),
  unread_admin integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  closed_by uuid
);

CREATE UNIQUE INDEX support_tickets_one_active_per_uid ON public.support_tickets (uid) WHERE status <> 'closed';
CREATE INDEX support_tickets_status_recent_idx ON public.support_tickets (status, last_message_at DESC);
CREATE INDEX support_tickets_user_idx ON public.support_tickets (user_id);
CREATE INDEX support_tickets_uid_idx ON public.support_tickets (uid);

GRANT SELECT ON public.support_tickets TO authenticated;
GRANT ALL ON public.support_tickets TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.support_ticket_no_seq TO service_role;

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read their own active ticket" ON public.support_tickets
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND status <> 'closed');

ALTER TABLE public.support_messages
  ADD COLUMN ticket_id uuid REFERENCES public.support_tickets(id) ON DELETE RESTRICT,
  ADD COLUMN images text[] NOT NULL DEFAULT '{}';

CREATE INDEX support_messages_ticket_idx ON public.support_messages (ticket_id, created_at);

DROP POLICY IF EXISTS "own_read" ON public.support_messages;
CREATE POLICY "Members read messages of their active ticket" ON public.support_messages
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.support_tickets t
      WHERE t.id = support_messages.ticket_id AND t.status <> 'closed'
    )
  );

CREATE FUNCTION public.support_block_delete()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'Support history cannot be deleted';
END;
$$;

CREATE TRIGGER support_tickets_no_delete BEFORE DELETE ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.support_block_delete();
CREATE TRIGGER support_messages_no_delete BEFORE DELETE ON public.support_messages
  FOR EACH ROW EXECUTE FUNCTION public.support_block_delete();

CREATE FUNCTION public.support_post_message(
  p_uid text,
  p_user_id uuid,
  p_sender text,
  p_body text,
  p_topic text,
  p_images text[],
  p_ticket_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_ticket public.support_tickets%ROWTYPE;
  v_message public.support_messages%ROWTYPE;
  v_new boolean := false;
  v_try integer := 0;
BEGIN
  IF p_sender NOT IN ('user', 'admin') THEN
    RAISE EXCEPTION 'invalid sender';
  END IF;

  IF p_sender = 'admin' THEN
    SELECT * INTO v_ticket FROM public.support_tickets
      WHERE id = p_ticket_id AND status <> 'closed' FOR UPDATE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'error', 'ticket_closed');
    END IF;
  ELSE
    LOOP
      v_try := v_try + 1;
      SELECT * INTO v_ticket FROM public.support_tickets
        WHERE uid = p_uid AND status <> 'closed' FOR UPDATE;
      EXIT WHEN FOUND;
      INSERT INTO public.support_tickets (uid, user_id, topic)
        VALUES (p_uid, p_user_id, coalesce(p_topic, ''))
        ON CONFLICT (uid) WHERE status <> 'closed' DO NOTHING
        RETURNING * INTO v_ticket;
      IF FOUND THEN
        v_new := true;
        EXIT;
      END IF;
      IF v_try >= 5 THEN
        RAISE EXCEPTION 'could not open a support ticket';
      END IF;
    END LOOP;
  END IF;

  INSERT INTO public.support_messages (uid, user_id, sender, body, topic, images, ticket_id, read_by_admin, read_by_user)
    VALUES (v_ticket.uid, v_ticket.user_id, p_sender, coalesce(p_body, ''), coalesce(p_topic, ''),
            coalesce(p_images, '{}'), v_ticket.id, p_sender = 'admin', p_sender = 'user')
    RETURNING * INTO v_message;

  UPDATE public.support_tickets SET
    last_message = CASE WHEN coalesce(p_body, '') <> '' THEN left(p_body, 200) ELSE '📷' END,
    last_sender = p_sender,
    last_message_at = v_message.created_at,
    unread_admin = CASE WHEN p_sender = 'user' THEN unread_admin + 1 ELSE unread_admin END,
    status = CASE WHEN p_sender = 'admin' AND status = 'open' THEN 'in_progress' ELSE status END,
    topic = CASE WHEN topic = '' AND coalesce(p_topic, '') <> '' THEN p_topic ELSE topic END
  WHERE id = v_ticket.id
  RETURNING * INTO v_ticket;

  RETURN jsonb_build_object(
    'ok', true,
    'new_ticket', v_new,
    'message', to_jsonb(v_message),
    'ticket', to_jsonb(v_ticket)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.support_post_message(text, uuid, text, text, text, text[], uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.support_post_message(text, uuid, text, text, text, text[], uuid) TO service_role;
REVOKE ALL ON FUNCTION public.support_block_delete() FROM PUBLIC, anon, authenticated;