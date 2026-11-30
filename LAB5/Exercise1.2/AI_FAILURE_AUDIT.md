# 1 AI Failure Audit — Lab 5, Exercise 1.2AI suggestion	Querying the assumed MongoDB container directly
Observed failure	MongoDB shell returned null despite successful API responses
Root cause	Database instance mismatch suspected; exact cause pending
Correction	Inspect the active Mongoose connection and collection
Verification	An independent database query returned endorsements equal to 4
Lesson learned	Verify the database instance before running manual queries

# 2 Task	T08 – Concurrent Endorsements
AI suggestion	Run integration tests using the existing test environment.
Observed failure	The test failed because MONGODB_URI was not available.
Root cause	Missing or unavailable MongoDB connection configuration in the test environment.
Correction	Configure a separate MongoDB URI for the test database.
Verification	Record the actual test results after rerunning.
Lesson learned	Verify environment variables before running integration tests.