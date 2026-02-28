import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const PERMISSIONS = [
  'catalog:read',
  'catalog:write',
  'orders:read',
  'orders:manage',
  'customers:read',
  'customers:manage',
  'settings:read',
  'settings:manage',
  'content:read',
  'content:manage',
] as const;

const READ_PERMISSIONS = [
  'catalog:read',
  'orders:read',
  'customers:read',
  'settings:read',
  'content:read',
] as const;

const DEFAULT_SETTINGS = [
  { key: 'store.name', value: 'EFluxCom Store', group: 'store', isPublic: true },
  { key: 'store.currency', value: 'USD', group: 'store', isPublic: true },
  { key: 'store.locale', value: 'en-US', group: 'store', isPublic: true },
  { key: 'store.timezone', value: 'UTC', group: 'store', isPublic: true },
  { key: 'tax.inclusive', value: false, group: 'tax', isPublic: false },
] as const;

const SEED_ADMIN_PASSWORD = process.env['SEED_ADMIN_PASSWORD'] ?? 'Admin123!';

async function seedAuthAndSettings(): Promise<void> {
  // Create permissions
  const permissionRecords = await Promise.all(
    PERMISSIONS.map((key) =>
      prisma.permission.upsert({
        where: { key },
        create: { key },
        update: {},
      }),
    ),
  );
  console.log(`Created ${permissionRecords.length} permissions`);

  // Create roles
  const superadminRole = await prisma.role.upsert({
    where: { name: 'superadmin' },
    create: { name: 'superadmin' },
    update: {},
  });

  const adminRole = await prisma.role.upsert({
    where: { name: 'admin' },
    create: { name: 'admin' },
    update: {},
  });
  console.log('Created roles: superadmin, admin');

  // Assign all permissions to superadmin
  for (const perm of permissionRecords) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: superadminRole.id, permissionId: perm.id },
      },
      create: { roleId: superadminRole.id, permissionId: perm.id },
      update: {},
    });
  }
  console.log('Assigned all permissions to superadmin');

  // Assign read permissions to admin
  const readPermRecords = permissionRecords.filter((p) =>
    (READ_PERMISSIONS as readonly string[]).includes(p.key),
  );
  for (const perm of readPermRecords) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: adminRole.id, permissionId: perm.id },
      },
      create: { roleId: adminRole.id, permissionId: perm.id },
      update: {},
    });
  }
  console.log('Assigned read permissions to admin');

  // Create initial admin user
  const adminPasswordHash = await bcrypt.hash(SEED_ADMIN_PASSWORD, 12);
  const adminUser = await prisma.adminUser.upsert({
    where: {
      admin_email_unique: { email: 'admin@efluxcom.local', deletedAt: null as unknown as Date },
    },
    create: {
      email: 'admin@efluxcom.local',
      passwordHash: adminPasswordHash,
      firstName: 'Admin',
      lastName: 'User',
    },
    update: {},
  });

  // Assign superadmin role to admin user
  await prisma.adminUserRole.upsert({
    where: {
      adminUserId_roleId: { adminUserId: adminUser.id, roleId: superadminRole.id },
    },
    create: { adminUserId: adminUser.id, roleId: superadminRole.id },
    update: {},
  });
  console.log(`Created admin user: admin@efluxcom.local (superadmin)`);

  // Create default store settings
  for (const setting of DEFAULT_SETTINGS) {
    await prisma.storeSettings.upsert({
      where: { key: setting.key },
      create: {
        key: setting.key,
        value: setting.value as never,
        group: setting.group,
        isPublic: setting.isPublic,
      },
      update: {},
    });
  }
  console.log(`Created ${DEFAULT_SETTINGS.length} default store settings`);
}

async function seedAttributes(): Promise<{
  colorDef: { id: string };
  sizeDef: { id: string };
  materialDef: { id: string };
}> {
  // Color attribute (SELECT)
  const colorDef = await prisma.attributeDefinition.upsert({
    where: { slug: 'color' },
    create: {
      name: 'Color',
      slug: 'color',
      type: 'SELECT',
      isFilterable: true,
      isVisible: true,
      position: 0,
    },
    update: {},
  });

  const colorOptions = ['Red', 'Blue', 'Green', 'Black', 'White'];
  for (let i = 0; i < colorOptions.length; i++) {
    const label = colorOptions[i];
    const value = label.toLowerCase();
    await prisma.attributeOption.upsert({
      where: {
        attributeDefinitionId_value: {
          attributeDefinitionId: colorDef.id,
          value,
        },
      },
      create: {
        attributeDefinitionId: colorDef.id,
        label,
        value,
        position: i,
      },
      update: {},
    });
  }

  // Size attribute (SELECT)
  const sizeDef = await prisma.attributeDefinition.upsert({
    where: { slug: 'size' },
    create: {
      name: 'Size',
      slug: 'size',
      type: 'SELECT',
      isFilterable: true,
      isVisible: true,
      position: 1,
    },
    update: {},
  });

  const sizeOptions = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  for (let i = 0; i < sizeOptions.length; i++) {
    const label = sizeOptions[i];
    const value = label.toLowerCase();
    await prisma.attributeOption.upsert({
      where: {
        attributeDefinitionId_value: {
          attributeDefinitionId: sizeDef.id,
          value,
        },
      },
      create: {
        attributeDefinitionId: sizeDef.id,
        label,
        value,
        position: i,
      },
      update: {},
    });
  }

  // Material attribute (TEXT)
  const materialDef = await prisma.attributeDefinition.upsert({
    where: { slug: 'material' },
    create: {
      name: 'Material',
      slug: 'material',
      type: 'TEXT',
      isFilterable: true,
      isVisible: true,
      position: 2,
    },
    update: {},
  });

  console.log('Created attribute definitions: Color, Size, Material');

  return { colorDef, sizeDef, materialDef };
}

async function seedCatalog(attributeIds: {
  colorDef: { id: string };
  sizeDef: { id: string };
  materialDef: { id: string };
}): Promise<{
  tshirtBlackM: { id: string };
  tshirtWhiteL: { id: string };
  mouseBlack: { id: string };
}> {
  // Categories
  const clothingCategory = await prisma.category.upsert({
    where: { category_slug_unique: { slug: 'clothing', deletedAt: null as unknown as Date } },
    create: {
      slug: 'clothing',
      name: 'Clothing',
      description: 'All clothing items',
      position: 0,
    },
    update: {},
  });

  await prisma.category.upsert({
    where: { category_slug_unique: { slug: 't-shirts', deletedAt: null as unknown as Date } },
    create: {
      slug: 't-shirts',
      name: 'T-Shirts',
      description: 'Casual t-shirts',
      parentId: clothingCategory.id,
      position: 0,
    },
    update: {},
  });

  const electronicsCategory = await prisma.category.upsert({
    where: { category_slug_unique: { slug: 'electronics', deletedAt: null as unknown as Date } },
    create: {
      slug: 'electronics',
      name: 'Electronics',
      description: 'Electronic devices and accessories',
      position: 1,
    },
    update: {},
  });

  await prisma.category.upsert({
    where: { category_slug_unique: { slug: 'accessories', deletedAt: null as unknown as Date } },
    create: {
      slug: 'accessories',
      name: 'Accessories',
      description: 'Fashion accessories',
      position: 2,
    },
    update: {},
  });

  console.log('Created categories: Clothing (T-Shirts), Electronics, Accessories');

  // Collection
  const newArrivalsCollection = await prisma.collection.upsert({
    where: { collection_slug_unique: { slug: 'new-arrivals', deletedAt: null as unknown as Date } },
    create: {
      slug: 'new-arrivals',
      name: 'New Arrivals',
      description: 'Latest products added to our store',
    },
    update: {},
  });
  console.log('Created collection: New Arrivals');

  // Product 1: Classic T-Shirt
  const tshirt = await prisma.product.upsert({
    where: {
      product_slug_unique: { slug: 'classic-cotton-tshirt', deletedAt: null as unknown as Date },
    },
    create: {
      slug: 'classic-cotton-tshirt',
      name: 'Classic Cotton T-Shirt',
      description: 'A comfortable cotton t-shirt for everyday wear.',
      shortDescription: 'Soft cotton tee',
      status: 'ACTIVE',
      metaTitle: 'Classic Cotton T-Shirt',
      metaDescription: 'Premium quality cotton t-shirt available in multiple colors and sizes.',
    },
    update: {},
  });

  // Connect T-Shirt to categories and collection
  await prisma.productCategory.upsert({
    where: { productId_categoryId: { productId: tshirt.id, categoryId: clothingCategory.id } },
    create: { productId: tshirt.id, categoryId: clothingCategory.id },
    update: {},
  });

  await prisma.productCollection.upsert({
    where: {
      productId_collectionId: { productId: tshirt.id, collectionId: newArrivalsCollection.id },
    },
    create: { productId: tshirt.id, collectionId: newArrivalsCollection.id },
    update: {},
  });

  // T-Shirt attribute: material
  await prisma.productAttributeValue.upsert({
    where: {
      productId_attributeDefinitionId: {
        productId: tshirt.id,
        attributeDefinitionId: attributeIds.materialDef.id,
      },
    },
    create: {
      productId: tshirt.id,
      attributeDefinitionId: attributeIds.materialDef.id,
      value: '100% Cotton',
    },
    update: {},
  });

  // T-Shirt variants
  const tshirtBlackM = await prisma.productVariant.upsert({
    where: { variant_sku_unique: { sku: 'TSH-BLK-M', deletedAt: null as unknown as Date } },
    create: {
      productId: tshirt.id,
      sku: 'TSH-BLK-M',
      name: 'Black / Medium',
      weight: 200,
      position: 0,
    },
    update: {},
  });

  await prisma.variantPrice.upsert({
    where: {
      variant_price_unique: {
        variantId: tshirtBlackM.id,
        currencyCode: 'USD',
        priceListId: null as unknown as string,
      },
    },
    create: { variantId: tshirtBlackM.id, currencyCode: 'USD', amount: 2999 },
    update: {},
  });

  const tshirtWhiteL = await prisma.productVariant.upsert({
    where: { variant_sku_unique: { sku: 'TSH-WHT-L', deletedAt: null as unknown as Date } },
    create: {
      productId: tshirt.id,
      sku: 'TSH-WHT-L',
      name: 'White / Large',
      weight: 210,
      position: 1,
    },
    update: {},
  });

  await prisma.variantPrice.upsert({
    where: {
      variant_price_unique: {
        variantId: tshirtWhiteL.id,
        currencyCode: 'USD',
        priceListId: null as unknown as string,
      },
    },
    create: { variantId: tshirtWhiteL.id, currencyCode: 'USD', amount: 2999 },
    update: {},
  });

  // Product 2: Wireless Mouse
  const mouse = await prisma.product.upsert({
    where: {
      product_slug_unique: { slug: 'wireless-ergonomic-mouse', deletedAt: null as unknown as Date },
    },
    create: {
      slug: 'wireless-ergonomic-mouse',
      name: 'Wireless Ergonomic Mouse',
      description: 'A sleek wireless mouse designed for all-day comfort.',
      shortDescription: 'Ergonomic wireless mouse',
      status: 'ACTIVE',
      metaTitle: 'Wireless Ergonomic Mouse',
      metaDescription: 'Premium wireless mouse with ergonomic design.',
    },
    update: {},
  });

  await prisma.productCategory.upsert({
    where: { productId_categoryId: { productId: mouse.id, categoryId: electronicsCategory.id } },
    create: { productId: mouse.id, categoryId: electronicsCategory.id },
    update: {},
  });

  await prisma.productCollection.upsert({
    where: {
      productId_collectionId: { productId: mouse.id, collectionId: newArrivalsCollection.id },
    },
    create: { productId: mouse.id, collectionId: newArrivalsCollection.id },
    update: {},
  });

  const mouseBlack = await prisma.productVariant.upsert({
    where: { variant_sku_unique: { sku: 'MSE-BLK', deletedAt: null as unknown as Date } },
    create: {
      productId: mouse.id,
      sku: 'MSE-BLK',
      name: 'Black',
      weight: 85,
      length: 12,
      width: 7,
      height: 4,
      dimensionUnit: 'CM',
      position: 0,
    },
    update: {},
  });

  await prisma.variantPrice.upsert({
    where: {
      variant_price_unique: {
        variantId: mouseBlack.id,
        currencyCode: 'USD',
        priceListId: null as unknown as string,
      },
    },
    create: { variantId: mouseBlack.id, currencyCode: 'USD', amount: 4999 },
    update: {},
  });

  console.log('Created products: Classic Cotton T-Shirt, Wireless Ergonomic Mouse');

  return {
    tshirtBlackM,
    tshirtWhiteL,
    mouseBlack,
  };
}

async function seedPricingAndPromotions(): Promise<{ defaultPriceListId: string }> {
  // Currencies
  const currencies = [
    { code: 'USD', name: 'US Dollar', symbol: '$', decimalPlaces: 2 },
    { code: 'EUR', name: 'Euro', symbol: '\u20AC', decimalPlaces: 2 },
    { code: 'GBP', name: 'British Pound', symbol: '\u00A3', decimalPlaces: 2 },
  ] as const;

  for (const currency of currencies) {
    await prisma.currency.upsert({
      where: { code: currency.code },
      create: { ...currency, isActive: true },
      update: {},
    });
  }
  console.log('Created currencies: USD, EUR, GBP');

  // Default price list
  const defaultPriceList = await prisma.priceList.upsert({
    where: { id: 'default-price-list' },
    create: {
      id: 'default-price-list',
      name: 'Default Price List',
      description: 'Default retail prices',
      currencyCode: 'USD',
      isDefault: true,
      priority: 0,
    },
    update: {},
  });
  console.log('Created default price list');

  // Tax category
  const generalTax = await prisma.taxCategory.upsert({
    where: { name: 'General' },
    create: {
      name: 'General',
      description: 'General merchandise tax category',
      isDefault: true,
    },
    update: {},
  });

  // Tax zone
  const usTaxZone = await prisma.taxZone
    .create({
      data: {
        name: 'US - Texas',
        countryCodes: ['US'],
        stateCodes: ['TX'],
      },
    })
    .catch(async () => {
      // Zone might exist; find it
      const existing = await prisma.taxZone.findFirst({ where: { name: 'US - Texas' } });
      return existing!;
    });

  // Tax rate (8.25%)
  await prisma.taxRate.upsert({
    where: {
      taxCategoryId_taxZoneId: {
        taxCategoryId: generalTax.id,
        taxZoneId: usTaxZone.id,
      },
    },
    create: {
      taxCategoryId: generalTax.id,
      taxZoneId: usTaxZone.id,
      name: 'Texas Sales Tax',
      rate: 0.0825,
      isCompound: false,
      priority: 0,
    },
    update: {},
  });
  console.log('Created tax category, zone, and rate (8.25%)');

  // Discounts
  const save10Discount = await prisma.discount
    .create({
      data: {
        name: '10% Off Everything',
        type: 'PERCENTAGE',
        value: 1000, // 10.00% in basis points
        scope: 'ORDER',
        isActive: true,
      },
    })
    .catch(async () => {
      const existing = await prisma.discount.findFirst({
        where: { name: '10% Off Everything', deletedAt: null },
      });
      return existing!;
    });

  const freeShipDiscount = await prisma.discount
    .create({
      data: {
        name: 'Free Shipping',
        type: 'FREE_SHIPPING',
        value: 0,
        scope: 'SHIPPING',
        minimumOrderAmount: 5000, // $50.00 minimum
        isActive: true,
      },
    })
    .catch(async () => {
      const existing = await prisma.discount.findFirst({
        where: { name: 'Free Shipping', deletedAt: null },
      });
      return existing!;
    });

  // Coupons
  await prisma.coupon.upsert({
    where: { code: 'SAVE10' },
    create: {
      discountId: save10Discount.id,
      code: 'SAVE10',
      usageLimit: 1000,
      usageLimitPerCustomer: 1,
      isActive: true,
    },
    update: {},
  });

  await prisma.coupon.upsert({
    where: { code: 'FREESHIP' },
    create: {
      discountId: freeShipDiscount.id,
      code: 'FREESHIP',
      isActive: true,
    },
    update: {},
  });
  console.log('Created discounts and coupons: SAVE10, FREESHIP');

  return { defaultPriceListId: defaultPriceList.id };
}

async function seedInventory(variantIds: {
  tshirtBlackM: { id: string };
  tshirtWhiteL: { id: string };
  mouseBlack: { id: string };
}): Promise<void> {
  // Warehouse
  const warehouse = await prisma.warehouse.upsert({
    where: { code: 'WH-MAIN' },
    create: {
      name: 'Main Warehouse',
      code: 'WH-MAIN',
      address1: '123 Commerce St',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      countryCode: 'US',
      isActive: true,
      priority: 0,
    },
    update: {},
  });
  console.log('Created warehouse: Main Warehouse (WH-MAIN)');

  // Inventory items + stock levels for each variant
  const variantStocks = [
    { variant: variantIds.tshirtBlackM, onHand: 100 },
    { variant: variantIds.tshirtWhiteL, onHand: 75 },
    { variant: variantIds.mouseBlack, onHand: 50 },
  ];

  for (const { variant, onHand } of variantStocks) {
    const inventoryItem = await prisma.inventoryItem.upsert({
      where: { variantId: variant.id },
      create: {
        variantId: variant.id,
        trackInventory: true,
        allowBackorder: false,
      },
      update: {},
    });

    await prisma.stockLevel.upsert({
      where: {
        inventoryItemId_warehouseId: {
          inventoryItemId: inventoryItem.id,
          warehouseId: warehouse.id,
        },
      },
      create: {
        inventoryItemId: inventoryItem.id,
        warehouseId: warehouse.id,
        onHand,
        reserved: 0,
        available: onHand,
      },
      update: {},
    });
  }
  console.log('Created inventory items and stock levels for all variants');
}

async function seedShippingAndPayments(): Promise<void> {
  // Shipping zones
  const usDomesticZone = await prisma.shippingZone
    .create({
      data: {
        name: 'US Domestic',
        countryCodes: ['US'],
        stateCodes: [],
        postalCodePatterns: [],
      },
    })
    .catch(async () => {
      const existing = await prisma.shippingZone.findFirst({ where: { name: 'US Domestic' } });
      return existing!;
    });

  const internationalZone = await prisma.shippingZone
    .create({
      data: {
        name: 'International',
        countryCodes: ['CA', 'GB', 'DE', 'FR', 'AU', 'JP'],
        stateCodes: [],
        postalCodePatterns: [],
      },
    })
    .catch(async () => {
      const existing = await prisma.shippingZone.findFirst({ where: { name: 'International' } });
      return existing!;
    });

  console.log('Created shipping zones: US Domestic, International');

  // Shipping methods
  const standardMethod = await prisma.shippingMethod
    .create({
      data: {
        name: 'Standard Shipping',
        description: 'Delivery in 5-7 business days',
        carrier: 'USPS',
        isActive: true,
        minDeliveryDays: 5,
        maxDeliveryDays: 7,
      },
    })
    .catch(async () => {
      const existing = await prisma.shippingMethod.findFirst({
        where: { name: 'Standard Shipping' },
      });
      return existing!;
    });

  const expressMethod = await prisma.shippingMethod
    .create({
      data: {
        name: 'Express Shipping',
        description: 'Delivery in 2-3 business days',
        carrier: 'FedEx',
        isActive: true,
        minDeliveryDays: 2,
        maxDeliveryDays: 3,
      },
    })
    .catch(async () => {
      const existing = await prisma.shippingMethod.findFirst({
        where: { name: 'Express Shipping' },
      });
      return existing!;
    });

  const freeShippingMethod = await prisma.shippingMethod
    .create({
      data: {
        name: 'Free Shipping',
        description: 'Free delivery in 7-10 business days on orders over $50',
        carrier: 'USPS',
        isActive: true,
        minDeliveryDays: 7,
        maxDeliveryDays: 10,
      },
    })
    .catch(async () => {
      const existing = await prisma.shippingMethod.findFirst({
        where: { name: 'Free Shipping' },
      });
      return existing!;
    });

  console.log('Created shipping methods: Standard, Express, Free Shipping');

  // Shipping rates
  const ratesToCreate = [
    {
      shippingMethodId: standardMethod.id,
      shippingZoneId: usDomesticZone.id,
      price: 599, // $5.99
      currencyCode: 'USD',
    },
    {
      shippingMethodId: expressMethod.id,
      shippingZoneId: usDomesticZone.id,
      price: 1499, // $14.99
      currencyCode: 'USD',
    },
    {
      shippingMethodId: standardMethod.id,
      shippingZoneId: internationalZone.id,
      price: 1999, // $19.99
      currencyCode: 'USD',
    },
    {
      shippingMethodId: freeShippingMethod.id,
      shippingZoneId: usDomesticZone.id,
      minOrderAmount: 5000, // $50.00
      price: 0,
      currencyCode: 'USD',
    },
  ];

  for (const rate of ratesToCreate) {
    await prisma.shippingRate.create({ data: rate }).catch(() => {
      // Rate might already exist
    });
  }

  console.log('Created shipping rates (4 rates)');

  // Payment provider config (Stripe)
  await prisma.paymentProviderConfig
    .create({
      data: {
        provider: 'stripe',
        displayName: 'Stripe',
        isActive: true,
        configEncrypted: Buffer.from('{}'),
        supportedCurrencies: ['USD', 'EUR', 'GBP'],
      },
    })
    .catch(() => {
      // Config might already exist
    });

  console.log('Created payment provider config: Stripe');
}

async function seedEventsAndNotifications(): Promise<void> {
  const templates = [
    {
      slug: 'order-confirmation',
      channel: 'EMAIL' as const,
      subjectTemplate: 'Order Confirmation - {{orderNumber}}',
      bodyTemplate: 'Your order {{orderNumber}} has been placed.',
      locale: 'en',
    },
    {
      slug: 'shipping-confirmation',
      channel: 'EMAIL' as const,
      subjectTemplate: 'Your Order Has Shipped - {{orderNumber}}',
      bodyTemplate: 'Your order {{orderNumber}} is on its way.',
      locale: 'en',
    },
    {
      slug: 'password-reset',
      channel: 'EMAIL' as const,
      subjectTemplate: 'Password Reset Request',
      bodyTemplate: 'Click the link to reset your password.',
      locale: 'en',
    },
    {
      slug: 'welcome',
      channel: 'EMAIL' as const,
      subjectTemplate: 'Welcome to {{storeName}}!',
      bodyTemplate: 'Welcome {{firstName}}, thank you for joining us!',
      locale: 'en',
    },
  ];

  for (const template of templates) {
    await prisma.notificationTemplate.upsert({
      where: {
        slug_channel_locale: {
          slug: template.slug,
          channel: template.channel,
          locale: template.locale,
        },
      },
      create: template,
      update: {},
    });
  }

  console.log(`Created ${templates.length} notification templates`);
}

async function main(): Promise<void> {
  console.log('Seeding database...');

  await seedAuthAndSettings();
  const attributeIds = await seedAttributes();
  const variantIds = await seedCatalog(attributeIds);
  await seedPricingAndPromotions();
  await seedInventory(variantIds);
  await seedShippingAndPayments();
  await seedEventsAndNotifications();

  console.log('Seeding complete!');
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
