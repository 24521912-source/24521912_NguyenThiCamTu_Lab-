import { z } from 'zod';

// Zod checks for eval support when the first object schema is created, and the content security policy
// blocks and reports that check. Importing z from here applies the setting before any schema exists.
z.config({ jitless: true });

export { z };
