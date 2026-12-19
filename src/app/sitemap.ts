import { MetadataRoute } from 'next';
import { getCompleteSurvivalRegister } from '@/data/rdwSurvivalRegister';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://p80legacy.nl';
  const lastModified = new Date();

  // 1. Hoofdpagina's
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/register`,
      lastModified,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/zoeken`,
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/tips`,
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ];

  // 2. Alle actieve P80 auto-pagina's uit het register
  const registerCars = getCompleteSurvivalRegister();
  const carRoutes: MetadataRoute.Sitemap = registerCars.map((car) => ({
    url: `${baseUrl}/auto/${car.cleanKenteken}`,
    lastModified,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [...staticRoutes, ...carRoutes];
}
