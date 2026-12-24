import 'server-only';
import {cache} from 'react';
// One pricing instant per SSR request; Order transactions pass their own fixed instant.
export const getPricingClock=cache(()=>new Date());
