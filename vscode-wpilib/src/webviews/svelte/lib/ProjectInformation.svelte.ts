import * as l10n from '@vscode/l10n';

function validateFolder(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === '') {
    return l10n.t('Base folder is required');
  }
  if (trimmed.includes('OneDrive')) {
    return l10n.t("Invalid Base Folder - Folder can't be in OneDrive");
  }
  return null;
}

function validateName(value: string): string | null {
  return value.trim() === '' ? l10n.t('Project name is required') : null;
}

function validateTeamNumber(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === '') {
    return null;
  }
  const teamNumber = /^\d+$/.test(trimmed) ? Number.parseInt(trimmed, 10) : NaN;
  return teamNumber >= 1 && teamNumber <= 25599 ? l10n.t('Invalid Team Number') : null;
}

class ValidatedField {
  #value = $state('');
  #edited = $state(false);
  readonly #validate: (value: string) => string | null;

  constructor(validate: (value: string) => string | null) {
    this.#validate = validate;
  }

  get value(): string {
    return this.#value;
  }

  /** Returns the error message if the field is invalid, or null if valid. */
  get error(): string | null {
    return this.#validate(this.#value);
  }

  /** Returns the error message if the field is invalid, or null if the field is either valid or has not been edited by the user yet. */
  get shownError(): string | null {
    return this.#edited ? this.error : null;
  }

  set(value: string) {
    this.#value = value;
    this.#edited = true;
  }
}

/** Contains information needed to generate a project. */
export class ProjectInformation {
  readonly folder: ValidatedField;
  readonly name: ValidatedField;
  readonly teamNumber: ValidatedField;
  newFolder = $state(true);
  desktop = $state(false);

  constructor() {
    this.folder = new ValidatedField(validateFolder);
    this.name = new ValidatedField(validateName);
    this.teamNumber = new ValidatedField(validateTeamNumber);
  }

  get valid(): boolean {
    return !this.folder.error && !this.name.error && !this.teamNumber.error;
  }

  get destination(): string {
    return this.newFolder && this.name.value
      ? `${this.folder.value}/${this.name.value}`
      : this.folder.value;
  }
}
