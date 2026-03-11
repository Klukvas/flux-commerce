import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../../../common/config/config.service.js';
import { CarrierError } from '../../../common/errors/carrier.error.js';
import type {
  CarrierProviderAdapter,
  CarrierRateParams,
  CarrierRate,
  CreateShipmentParams,
  ShipmentResult,
  TrackingResult,
  CarrierCity,
  CarrierWarehouse,
} from './carrier-provider.interface.js';

const TIMEOUT_MS = 10_000;

interface NovaPoshtaResponse<T> {
  readonly success: boolean;
  readonly data: readonly T[];
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

@Injectable()
export class NovaPoshtaAdapter implements CarrierProviderAdapter {
  readonly carrierName = 'nova-poshta';
  private readonly logger = new Logger(NovaPoshtaAdapter.name);

  constructor(private readonly config: AppConfigService) {}

  private getApiKey(): string {
    const key = this.config.get('NOVA_POSHTA_API_KEY');
    if (!key) {
      throw new CarrierError('Nova Poshta API key is not configured');
    }
    return key;
  }

  private getApiUrl(): string {
    return this.config.get('NOVA_POSHTA_API_URL');
  }

  private async apiRequest<T>(
    modelName: string,
    calledMethod: string,
    methodProperties: Record<string, unknown>,
  ): Promise<readonly T[]> {
    const url = this.getApiUrl();
    const body = {
      apiKey: this.getApiKey(),
      modelName,
      calledMethod,
      methodProperties,
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => 'Unknown error');
      throw new CarrierError(`Nova Poshta API error (${response.status}): ${text}`);
    }

    const result = (await response.json()) as NovaPoshtaResponse<T>;

    if (!result.success) {
      const errorMessage = result.errors.join('; ') || 'Unknown API error';
      throw new CarrierError(`Nova Poshta API: ${errorMessage}`);
    }

    return result.data;
  }

  async getRates(params: CarrierRateParams): Promise<readonly CarrierRate[]> {
    try {
      const data = await this.apiRequest<{
        Cost: number;
        EstimatedDeliveryDate: string;
        ServiceType: string;
        Description?: string;
      }>('InternetDocument', 'getDocumentPrice', {
        CitySender: params.citySenderRef,
        CityRecipient: params.cityRecipientRef,
        Weight: String(params.weight),
        Cost: String(params.cost / 100),
        SeatsAmount: String(params.seatsAmount ?? 1),
        ServiceType: 'WarehouseWarehouse',
      });

      return data.map((item) => ({
        cost: Math.round(item.Cost * 100),
        estimatedDays: this.parseEstimatedDays(item.EstimatedDeliveryDate),
        serviceType: item.ServiceType ?? 'WarehouseWarehouse',
        description: item.Description ?? `Delivery: ${item.EstimatedDeliveryDate}`,
      }));
    } catch (error) {
      if (error instanceof CarrierError) throw error;
      const message = error instanceof Error ? error.message : 'Unknown error';
      throw new CarrierError(`Failed to get Nova Poshta rates: ${message}`);
    }
  }

  async createShipment(params: CreateShipmentParams): Promise<ShipmentResult> {
    try {
      const senderRef = params.senderRef || this.config.get('NOVA_POSHTA_SENDER_REF');
      if (!senderRef) {
        throw new CarrierError(
          'Nova Poshta sender ref is not configured. Set NOVA_POSHTA_SENDER_REF or provide senderRef.',
        );
      }

      const data = await this.apiRequest<{
        Ref: string;
        IntDocNumber: string;
        CostOnSite: number;
        EstimatedDeliveryDate: string;
      }>('InternetDocument', 'save', {
        Sender: senderRef,
        CitySender: '',
        SenderAddress: '',
        ContactSender: '',
        SendersPhone: '',
        RecipientName: params.recipientName,
        RecipientsPhone: params.recipientPhone,
        CityRecipient: params.cityRecipientRef,
        RecipientAddress: params.warehouseRecipientRef,
        Weight: String(params.weight),
        Cost: String(params.cost / 100),
        CargoType: 'Parcel',
        SeatsAmount: '1',
        Description: params.description,
        PayerType: params.payerType,
        PaymentMethod: 'Cash',
        ServiceType: 'WarehouseWarehouse',
      });

      const doc = data[0];
      if (!doc) {
        throw new CarrierError('Nova Poshta returned empty response for shipment creation');
      }

      this.logger.log(`Created Nova Poshta shipment: ${doc.IntDocNumber}`);

      return {
        trackingNumber: doc.IntDocNumber,
        estimatedDeliveryDate: doc.EstimatedDeliveryDate,
        cost: Math.round(doc.CostOnSite * 100),
      };
    } catch (error) {
      if (error instanceof CarrierError) throw error;
      const message = error instanceof Error ? error.message : 'Unknown error';
      throw new CarrierError(`Failed to create Nova Poshta shipment: ${message}`);
    }
  }

  async trackShipment(trackingNumber: string): Promise<TrackingResult> {
    try {
      const data = await this.apiRequest<{
        Status: string;
        StatusCode: string;
        ActualDeliveryDate?: string;
        RecipientFullName?: string;
      }>('TrackingDocument', 'getStatusDocuments', {
        Documents: [{ DocumentNumber: trackingNumber }],
      });

      const doc = data[0];
      if (!doc) {
        throw new CarrierError(`Tracking info not found for ${trackingNumber}`);
      }

      return {
        status: doc.Status,
        statusCode: Number(doc.StatusCode),
        deliveryDate: doc.ActualDeliveryDate || undefined,
        receivedBy: doc.RecipientFullName || undefined,
      };
    } catch (error) {
      if (error instanceof CarrierError) throw error;
      const message = error instanceof Error ? error.message : 'Unknown error';
      throw new CarrierError(`Failed to track Nova Poshta shipment: ${message}`);
    }
  }

  async searchCities(query: string): Promise<readonly CarrierCity[]> {
    try {
      const data = await this.apiRequest<{
        Ref: string;
        Description: string;
        AreaDescription: string;
      }>('Address', 'getCities', {
        FindByString: query,
        Limit: '20',
      });

      return data.map((city) => ({
        ref: city.Ref,
        name: city.Description,
        area: city.AreaDescription,
      }));
    } catch (error) {
      if (error instanceof CarrierError) throw error;
      const message = error instanceof Error ? error.message : 'Unknown error';
      throw new CarrierError(`Failed to search Nova Poshta cities: ${message}`);
    }
  }

  async searchWarehouses(cityRef: string, query?: string): Promise<readonly CarrierWarehouse[]> {
    try {
      const properties: Record<string, unknown> = {
        CityRef: cityRef,
        Limit: '50',
        ...(query ? { FindByString: query } : {}),
      };

      const data = await this.apiRequest<{
        Ref: string;
        Description: string;
        Number: string;
        CityRef: string;
      }>('Address', 'getWarehouses', properties);

      return data.map((wh) => ({
        ref: wh.Ref,
        description: wh.Description,
        number: Number(wh.Number),
        cityRef: wh.CityRef,
      }));
    } catch (error) {
      if (error instanceof CarrierError) throw error;
      const message = error instanceof Error ? error.message : 'Unknown error';
      throw new CarrierError(`Failed to search Nova Poshta warehouses: ${message}`);
    }
  }

  private parseEstimatedDays(dateString: string): number {
    const deliveryDate = new Date(dateString);
    const now = new Date();
    const diffMs = deliveryDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return Math.max(1, diffDays);
  }
}
