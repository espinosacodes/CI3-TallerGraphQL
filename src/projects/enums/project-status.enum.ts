import { registerEnumType } from '@nestjs/graphql';

export enum ProjectStatus {
  PLANNED = 'PLANNED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  ARCHIVED = 'ARCHIVED',
}

registerEnumType(ProjectStatus, { name: 'ProjectStatus' });
