DROP TRIGGER IF EXISTS board_hourly_limit;
CREATE TRIGGER board_hourly_limit BEFORE INSERT ON abuse_events
WHEN (SELECT count(*) FROM abuse_events WHERE action=NEW.action
  AND visitor_key=NEW.visitor_key AND julianday(created_at)>julianday('now','-1 hour'))
  >= CASE NEW.action WHEN 'submit' THEN 5 WHEN 'vote' THEN 60 WHEN 'target' THEN 30 WHEN 'click' THEN 120 WHEN 'visit' THEN 120 ELSE 0 END
BEGIN
  SELECT RAISE(ABORT,'rate limit');
END;
