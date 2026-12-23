/** Sections of the decision annex, in no particular order: entries keep the order in which they were taken. */
export enum CreationStep {
  Options = 'Options',
  Homeland = 'Homeland',
  Attributes = 'Attributes',
  AttributeAspects = 'Attribute Aspects',
  Caste = 'Caste',
  Story = 'Story',
  Archetype = 'Archetype',
  Nature = 'Nature',
  Education = 'Education',
  ExiledBackground = 'Exiled Background',
  NotableEvent = 'Notable Event',
  AttributesAndSkills = 'Attributes & Skills',
  TalentAndLanguages = 'Talent & Languages',
  FortunePoints = 'Fortune Points',
  Equipment = 'Equipment',
  WeedOfSorcery = 'Weed of Sorcery',
  Spells = 'Spells',
}

export enum DecisionMethod {
  Selected = 'Selected',
  Rolled = 'Rolled',
}

export interface IDecision {
  step: CreationStep;
  label: string;
  choice: string;
  method: string;
}

export interface IStepEffects {
  step: CreationStep;
  effects: string[];
}
