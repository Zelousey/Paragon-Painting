import * as logger from 'firebase-functions/logger';
import { IMAGE_MODELS, TEXT_MODELS, withModel as tryModels } from '../../shared/aiModels';

export { IMAGE_MODELS, TEXT_MODELS };

/** Tries the models in order (see shared/aiModels.ts), logging which one answered. */
export function withModel<T>(feature: string, candidates: string[], run: (model: string) => Promise<T>) {
  return tryModels(feature, candidates, run, (event, detail) =>
    event === 'in-use' ? logger.info('gemini model in use', detail) : logger.warn('gemini model unavailable, trying the next', detail));
}
