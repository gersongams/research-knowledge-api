import { ZodError } from 'zod';

export interface ValidationErrorDetail {
  field: string;
  message: string;
  received?: unknown;
  hint?: string;
}

export interface FormattedValidationError {
  message: string;
  code: 'VALIDATION_ERROR';
  details: ValidationErrorDetail[];
}

const TEMPLATE_VAR_REGEX = /\{\{([^}]+)\}\}/g;

function checkForUnresolvedVariables(value: unknown): string | null {
  if (typeof value !== 'string') return null;

  const matches = value.match(TEMPLATE_VAR_REGEX);
  if (matches) {
    const varNames = matches.map(m => m.replace(/[{}]/g, ''));
    return `Unresolved variable(s): ${varNames.join(', ')}. Run the request that creates this value first.`;
  }
  return null;
}

export function checkUnresolvedTemplateVars(body: unknown): FormattedValidationError | null {
  if (typeof body !== 'object' || body === null) return null;

  const details: ValidationErrorDetail[] = [];

  function scanObject(obj: Record<string, unknown>, path: string[] = []) {
    for (const [key, value] of Object.entries(obj)) {
      const currentPath = [...path, key];
      const fieldName = currentPath.join('.');

      if (typeof value === 'string') {
        const hint = checkForUnresolvedVariables(value);
        if (hint) {
          details.push({
            field: fieldName,
            message: 'Contains unresolved template variable',
            received: value,
            hint,
          });
        }
      } else if (Array.isArray(value)) {
        value.forEach((item, index) => {
          if (typeof item === 'string') {
            const hint = checkForUnresolvedVariables(item);
            if (hint) {
              details.push({
                field: `${fieldName}[${index}]`,
                message: 'Contains unresolved template variable',
                received: item,
                hint,
              });
            }
          } else if (typeof item === 'object' && item !== null) {
            scanObject(item as Record<string, unknown>, [...currentPath, String(index)]);
          }
        });
      } else if (typeof value === 'object' && value !== null) {
        scanObject(value as Record<string, unknown>, currentPath);
      }
    }
  }

  scanObject(body as Record<string, unknown>);

  if (details.length === 0) return null;

  const fields = details.map(d => d.field).join(', ');
  return {
    message: `Unresolved template variables in field(s): ${fields}. Make sure to run prerequisite requests first.`,
    code: 'VALIDATION_ERROR',
    details,
  };
}

export function formatZodError(error: ZodError): FormattedValidationError {
  const details: ValidationErrorDetail[] = error.issues.map((issue) => {
    const field = issue.path.length > 0 ? issue.path.join('.') : 'body';
    const detail: ValidationErrorDetail = {
      field,
      message: issue.message,
    };

    // Add received value for type errors (helpful for debugging)
    if ('received' in issue && issue.received !== undefined) {
      detail.received = issue.received;

      // Check if the received value contains unresolved template variables
      const unresolvedHint = checkForUnresolvedVariables(issue.received);
      if (unresolvedHint) {
        detail.hint = unresolvedHint;
      }
    }

    return detail;
  });

  // Check if any detail has unresolved variables hint
  const unresolvedVars = details.filter(d => d.hint);

  let message: string;
  if (unresolvedVars.length > 0) {
    const fields = unresolvedVars.map(d => d.field).join(', ');
    message = `Validation failed: unresolved template variables in field(s): ${fields}`;
  } else {
    const fieldList = details.map(d => d.field).join(', ');
    message = details.length === 1
      ? `Validation failed for field '${details[0].field}': ${details[0].message}`
      : `Validation failed for ${details.length} fields: ${fieldList}`;
  }

  return {
    message,
    code: 'VALIDATION_ERROR',
    details,
  };
}
