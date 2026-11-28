import { apiRequest } from './api';

export interface ContactSupportPayload {
  topic: string;
  email: string;
  message: string;
  screenshot?: string;
  screenshotMimeType?: string;
}

export interface SubmitFeedbackPayload {
  type?: 'feedback' | 'rating';
  rating?: number;
  category?: string;
  tags?: string[];
  message?: string;
  includeDeviceInfo?: boolean;
  deviceInfo?: {
    platform?: string;
    osVersion?: string;
    appVersion?: string;
    modelName?: string;
  };
}

export const supportService = {
  async contactSupport(
    payload: ContactSupportPayload
  ): Promise<{ success: boolean; message: string; data: any }> {
    return apiRequest<{ success: boolean; message: string; data: any }>('/support/contact', {
      method: 'POST',
      body: payload,
      requiresAuth: true,
    });
  },

  async submitFeedback(
    payload: SubmitFeedbackPayload
  ): Promise<{ success: boolean; message: string; data: any }> {
    return apiRequest<{ success: boolean; message: string; data: any }>('/support/feedback', {
      method: 'POST',
      body: payload,
      requiresAuth: true,
    });
  },

  async getMyTickets(): Promise<{ success: boolean; data: any[] }> {
    return apiRequest<{ success: boolean; data: any[] }>('/support/my-tickets', {
      method: 'GET',
      requiresAuth: true,
    });
  },
};
