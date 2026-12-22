import { z } from 'zod';

// zod compiles object parsers with `new Function`, which the content security policy forbids
// this module must be imported before any module that creates an object schema
z.config({ jitless: true });
