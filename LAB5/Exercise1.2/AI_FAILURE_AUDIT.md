# AI Failure Audit — Lab 5, Exercise 1.2AI suggestion	Querying the assumed MongoDB container directly
Observed failure	MongoDB shell returned null despite successful API responses
Root cause	Database instance mismatch suspected; exact cause pending
Correction	Inspect the active Mongoose connection and collection
Verification	An independent database query returned endorsements equal to 4
Lesson learned	Verify the database instance before running manual queries