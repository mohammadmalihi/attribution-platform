import type { ZodError } from 'zod';

export interface EventValidationIssue {
  path: string;
  message: string;
  code: string;
}

export class EventValidationError extends Error {
  readonly issues: EventValidationIssue[];

  constructor(error: ZodError) {
    const issues = error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
      code: issue.code,
    }));
    const summary = issues.map((issue) => `${issue.path || '(root)'}: ${issue.message}`).join('; ');
    super(`event validation failed: ${summary}`);
    this.name = 'EventValidationError';
    this.issues = issues;
  }
}

export class EventDeserializationError extends Error {
  constructor(reason: string) {
    super(`event deserialization failed: ${reason}`);
    this.name = 'EventDeserializationError';
  }
}
