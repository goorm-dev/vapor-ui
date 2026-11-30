import type { EmittedJs, Raws } from '../types';

export function emitJs(_raws: Raws): EmittedJs {
    return {
        code: 'export {};\n',
        types: 'export {};\n',
    };
}
