INSERT INTO offers(id,title,merchant,url,discount_label,description,category,starts_at,tint,initials,created_at) VALUES ('qa-dec27-d1','Test 2 for $9','TEST','https://example.com','2 for $9','QA','food',datetime('now'),'blue','QA',datetime('now'));
INSERT INTO votes VALUES ('qa-vote-dec27','qa-dec27-d1','qa-visitor',datetime('now'));
INSERT INTO rank_targets VALUES ('qa-rank-dec27','qa-dec27-d1','qa-visitor',4,datetime('now'));
SELECT title,vote_count,target_rank FROM offers JOIN rank_targets ON offers.id=rank_targets.offer_id WHERE offers.id='qa-dec27-d1';
DELETE FROM votes WHERE id='qa-vote-dec27' AND offer_id='qa-dec27-d1';
DELETE FROM rank_targets WHERE id='qa-rank-dec27' AND offer_id='qa-dec27-d1';
SELECT vote_count FROM offers WHERE id='qa-dec27-d1';
DELETE FROM offers WHERE id='qa-dec27-d1' AND merchant='TEST';
SELECT count(*) AS remaining FROM offers;
