import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class CategoryModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  slug!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field(() => String, { nullable: true })
  parentId?: string | null;

  @Field(() => Int)
  position!: number;

  @Field(() => String, { nullable: true })
  metaTitle?: string | null;

  @Field(() => String, { nullable: true })
  metaDescription?: string | null;

  @Field(() => Int)
  productCount?: number;

  @Field(() => [CategoryModel], { nullable: true })
  children?: CategoryModel[];

  @Field(() => CategoryModel, { nullable: true })
  parent?: CategoryModel | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
