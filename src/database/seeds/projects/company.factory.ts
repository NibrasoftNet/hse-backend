import { Injectable } from '@nestjs/common';
import { faker } from '@faker-js/faker';
import { CompanyEntity } from 'src/company/entities/company.entity';

@Injectable()
export class CompanyFactory {
  constructor() {}

  /**
   * Creates a company with random data
   */
  createCompany(tenantId: string): Partial<CompanyEntity> {
    const companyNames = [
      'BuildTech Solutions',
      'Premier Construction Group',
      'Elite Engineering Services',
      'Modern Architecture Studio',
      'Quality Builders Inc',
      'Professional Contractors Ltd',
      'Advanced Construction Systems',
      'Innovative Design Partners',
      'Reliable Building Services',
      'Expert Construction Consultants',
    ];

    const descriptions = [
      'Leading provider of construction and engineering services with over 20 years of experience',
      'Specialized in residential and commercial construction projects',
      'Expert team delivering quality construction solutions',
      'Innovative architectural and engineering services',
      'Professional construction management and consulting',
      'Comprehensive building and renovation services',
      'Trusted partner for construction excellence',
      'Quality-focused construction and design services',
      'Full-service construction and project management',
      'Experienced professionals in construction industry',
    ];

    const colors = [
      '#5bb450', // Green
      '#3b82f6', // Blue
      '#f59e0b', // Orange
      '#8b5cf6', // Purple
      '#ef4444', // Red
      '#10b981', // Emerald
      '#06b6d4', // Cyan
      '#f97316', // Orange
      '#6366f1', // Indigo
      '#ec4899', // Pink
    ];

    return {
      tenantId,
      name: faker.helpers.arrayElement(companyNames),
      description: faker.helpers.arrayElement(descriptions),
      registrationNumber: faker.string.alphanumeric(10).toUpperCase(),
      availableSubscriptionTokens: faker.number.int({ min: 50, max: 200 }),
      hexColor: faker.helpers.arrayElement(colors),
      verified: faker.datatype.boolean({ probability: 0.7 }), // 70% chance of being verified
      active: true,
    };
  }
}
