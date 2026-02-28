import { InputType, Field, Int } from '@nestjs/graphql';

@InputType()
export class ListEventLogsInput {
  @Field(() => Int, { nullable: true, defaultValue: 20 })
  first?: number;

  @Field(() => String, { nullable: true })
  after?: string;

  @Field(() => String, { nullable: true })
  eventType?: string;

  @Field(() => String, { nullable: true })
  aggregateType?: string;

  @Field(() => String, { nullable: true })
  aggregateId?: string;
}
