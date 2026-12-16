# Shared leaderboard
Production project: kids-games-ranking, Seoul, Free.
All rankings are optional and use an anonymous auth account and a generated nickname shared by games on the same browser origin. No camera data, real names or chat is uploaded. Day/week use Asia/Seoul (week starts Monday); daily best for scored games, accumulated new activity for collection/ASMR and game wins.
Public tables cannot be directly accessed: private schema, deny-by-default RLS, authenticated scoped RPC. Server validates ownership, elapsed time, upper limits, duplicate requests and rate limits. Client-reported score integrity is not fully enforceable.
Additional games: gem puzzle collected gems, snake & ladders solo AI wins, same picture solo inverse completion time, animal matching difficulty and elapsed time points. External school and gift roulette are excluded (no editable source or comparable score).
Tested guest signup, two distinct accounts, 3 periods, unauthorized session rejection, upper limit rejection, duplicate rejection and profile removal. CAPTCHA is not configured; monitor anonymous-user abuse and free limits. 
