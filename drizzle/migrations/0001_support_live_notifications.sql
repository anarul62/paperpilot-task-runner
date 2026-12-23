CREATE FUNCTION public.support_notify_ticket() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.status IS NOT DISTINCT FROM OLD.status AND NEW.last_message_at IS NOT DISTINCT FROM OLD.last_message_at THEN RETURN NEW; END IF;
  END IF;
  IF NEW.user_id IS NOT NULL THEN
    PERFORM realtime.send('{}'::jsonb, 'changed', 'support:user:' || NEW.user_id::text, true);
  END IF;
  PERFORM realtime.send('{}'::jsonb, 'changed', 'support:admin', true);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.support_notify_ticket() FROM public, anon, authenticated;
CREATE TRIGGER support_ticket_notifications AFTER INSERT OR UPDATE ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION public.support_notify_ticket();
CREATE POLICY "Private support notifications" ON realtime.messages FOR SELECT TO authenticated USING (
  (select realtime.topic()) = 'support:user:' || (select auth.uid())::text
  OR ((select realtime.topic()) = 'support:admin' AND (select auth.uid()) IN (select user_id from public.user_roles where role = 'admin'))
);
CREATE FUNCTION public.support_dashboard_counts() RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'deposit', count(distinct uid) FILTER (WHERE sender = 'user' AND topic = 'deposit' AND NOT read_by_admin),
    'withdraw', count(distinct uid) FILTER (WHERE sender = 'user' AND topic = 'withdraw' AND NOT read_by_admin),
    'members', count(distinct uid) FILTER (WHERE sender = 'user')
  ) FROM public.support_messages;
$$;
REVOKE ALL ON FUNCTION public.support_dashboard_counts() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.support_dashboard_counts() TO service_role;