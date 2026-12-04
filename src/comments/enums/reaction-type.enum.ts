import { registerEnumType } from '@nestjs/graphql';

export enum ReactionType {
  LIKE = 'LIKE',
  LOVE = 'LOVE',
  LAUGH = 'LAUGH',
  WOW = 'WOW',
  SAD = 'SAD',
}

registerEnumType(ReactionType, { name: 'ReactionType' });
