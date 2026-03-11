export interface CarrierRateParams {
  readonly citySenderRef: string;
  readonly cityRecipientRef: string;
  readonly weight: number;
  readonly cost: number;
  readonly seatsAmount?: number;
}

export interface CarrierRate {
  readonly cost: number;
  readonly estimatedDays: number;
  readonly serviceType: string;
  readonly description: string;
}

export interface CreateShipmentParams {
  readonly senderRef: string;
  readonly recipientName: string;
  readonly recipientPhone: string;
  readonly cityRecipientRef: string;
  readonly warehouseRecipientRef: string;
  readonly weight: number;
  readonly cost: number;
  readonly description: string;
  readonly payerType: 'Sender' | 'Recipient';
}

export interface ShipmentResult {
  readonly trackingNumber: string;
  readonly estimatedDeliveryDate: string;
  readonly cost: number;
}

export interface TrackingResult {
  readonly status: string;
  readonly statusCode: number;
  readonly deliveryDate?: string;
  readonly receivedBy?: string;
}

export interface CarrierCity {
  readonly ref: string;
  readonly name: string;
  readonly area: string;
}

export interface CarrierWarehouse {
  readonly ref: string;
  readonly description: string;
  readonly number: number;
  readonly cityRef: string;
}

export interface CarrierProviderAdapter {
  readonly carrierName: string;

  getRates(params: CarrierRateParams): Promise<readonly CarrierRate[]>;
  createShipment(params: CreateShipmentParams): Promise<ShipmentResult>;
  trackShipment(trackingNumber: string): Promise<TrackingResult>;
  searchCities(query: string): Promise<readonly CarrierCity[]>;
  searchWarehouses(cityRef: string, query?: string): Promise<readonly CarrierWarehouse[]>;
}

export const CARRIER_PROVIDER_ADAPTERS = Symbol('CARRIER_PROVIDER_ADAPTERS');
export const CARRIER_PROVIDER_REGISTRY = Symbol('CARRIER_PROVIDER_REGISTRY');

export interface CarrierProviderRegistry {
  get(carrierName: string): CarrierProviderAdapter;
  has(carrierName: string): boolean;
}
