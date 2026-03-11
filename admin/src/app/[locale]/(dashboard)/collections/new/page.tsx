'use client';

import { useRouter } from 'next/navigation';
import { useMutation } from 'urql';
import { useTranslations, useLocale } from 'next-intl';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { CREATE_COLLECTION_MUTATION, ADD_PRODUCT_TO_COLLECTION } from '@/operations/collections';
import { CollectionForm, type CollectionFormValues } from '@/components/forms/collection-form';
import { handleMutationResult } from '@/lib/utils/result';

export default function NewCollectionPage() {
  const t = useTranslations('collections');
  const router = useRouter();
  const locale = useLocale();

  const [{ fetching }, executeCreate] = useMutation(CREATE_COLLECTION_MUTATION);
  const [, executeAddProduct] = useMutation(ADD_PRODUCT_TO_COLLECTION);

  async function handleSubmit(values: CollectionFormValues, productIds: readonly string[]) {
    const result = await executeCreate({
      input: {
        name: values.name,
        slug: values.slug || undefined,
        description: values.description || undefined,
      },
    });

    handleMutationResult(result.data?.createCollection, {
      successType: 'CreateCollectionSuccess',
      successMessage: t('collectionCreated'),
      onSuccess: async (data: { collection?: { id: string; slug: string } }) => {
        const collectionId = data.collection?.id;
        if (collectionId && productIds.length > 0) {
          await Promise.all(
            productIds.map((productId) => executeAddProduct({ collectionId, productId })),
          );
        }
        const slug = data.collection?.slug;
        router.push(`/${locale}/collections${slug ? `/${slug}` : ''}`);
      },
    });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/${locale}/collections`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t('title')}
          </Link>
        </Button>
      </div>
      <h1 className="text-2xl font-bold">{t('newCollection')}</h1>
      <CollectionForm onSubmit={handleSubmit} isLoading={fetching} showProductPicker />
    </div>
  );
}
