## Seed Data

The development database can be populated with three
sample EvidenceReel documents.

Run the seed command:

```bash
npm run seed
```

The seed script uses fixed document identifiers and
an upsert operation with `$setOnInsert`.

Running the script multiple times does not create
duplicate documents or reset existing endorsement counts.

The script is restricted to the development database.

## Endorsement API

### Endpoint

`PATCH /api/v2/reels/:id/endorse`

The endpoint increments the endorsement counter by one
using MongoDB's atomic `$inc` operator.

No request body is required.

### Example Request

```bash
curl -X PATCH http://localhost:3000/api/v2/reels/507f1f77bcf86cd799439091/endorse
```

### Response Status Codes

| Status | Description |
|--------|-------------|
| 200 | Endorsement updated successfully |
| 400 | Invalid reel identifier |
| 404 | Reel not found |
| 500 | Unexpected server error |

### Concurrency Verification

Start the backend:

```bash
npm start
```

Run the manual verification script in another terminal:

```bash
node --env-file=.env scripts/verify-concurrency.js
```

The script sends 50 concurrent endorsement requests
and checks the final persisted endorsement count.

### Automated Tests

```bash
npm test
```

Integration tests use a separate test database to avoid
modifying development data.

### Sample Data Limitations

The seeded video URLs are placeholders for API testing.
They must be replaced with accessible video resources
before frontend video playback is demonstrated.