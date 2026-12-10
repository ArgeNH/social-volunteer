/** Approximate public points in Bogotá localities, for fictitious sample data only. */
export interface Place {
  locality: string
  spot: string
  lat: number
  lng: number
}

export const BOGOTA_PLACES: readonly Place[] = [
  { locality: 'Usaquén', spot: 'Parque Usaquén', lat: 4.6948, lng: -74.0308 },
  { locality: 'Usaquén', spot: 'Cerros de Torca', lat: 4.7689, lng: -74.0296 },
  { locality: 'Chapinero', spot: 'Parque de los Hippies', lat: 4.6489, lng: -74.0627 },
  { locality: 'Chapinero', spot: 'Quebrada La Vieja', lat: 4.6553, lng: -74.0493 },
  { locality: 'Santa Fe', spot: 'Parque de la Independencia', lat: 4.6113, lng: -74.0687 },
  { locality: 'La Candelaria', spot: 'Plaza del Chorro de Quevedo', lat: 4.5976, lng: -74.0686 },
  { locality: 'San Cristóbal', spot: 'Parque San Cristóbal', lat: 4.5672, lng: -74.0857 },
  { locality: 'Usme', spot: 'Vereda Los Soches', lat: 4.4889, lng: -74.1078 },
  { locality: 'Tunjuelito', spot: 'Parque El Tunal', lat: 4.5747, lng: -74.1315 },
  { locality: 'Bosa', spot: 'Humedal Tibanica', lat: 4.6083, lng: -74.2043 },
  { locality: 'Bosa', spot: 'Parque Clarelandia', lat: 4.6207, lng: -74.1925 },
  { locality: 'Kennedy', spot: 'Parque Timiza', lat: 4.6104, lng: -74.1544 },
  { locality: 'Kennedy', spot: 'Humedal La Vaca', lat: 4.6275, lng: -74.1707 },
  { locality: 'Fontibón', spot: 'Humedal Meandro del Say', lat: 4.6912, lng: -74.1598 },
  { locality: 'Engativá', spot: 'Humedal Jaboque', lat: 4.7134, lng: -74.1201 },
  { locality: 'Engativá', spot: 'Parque San Andrés', lat: 4.6993, lng: -74.0936 },
  { locality: 'Suba', spot: 'Humedal La Conejera', lat: 4.7618, lng: -74.1033 },
  { locality: 'Suba', spot: 'Parque Fontanar del Río', lat: 4.7484, lng: -74.0987 },
  { locality: 'Barrios Unidos', spot: 'Parque El Lago', lat: 4.6658, lng: -74.0712 },
  {
    locality: 'Teusaquillo',
    spot: 'Parque Metropolitano Simón Bolívar',
    lat: 4.6586,
    lng: -74.0939,
  },
  { locality: 'Los Mártires', spot: 'Plaza de Paloquemao', lat: 4.6164, lng: -74.0866 },
  { locality: 'Antonio Nariño', spot: 'Parque Ciudad Jardín', lat: 4.5862, lng: -74.0997 },
  { locality: 'Puente Aranda', spot: 'Parque Ciudad Montes', lat: 4.6043, lng: -74.1156 },
  { locality: 'Rafael Uribe Uribe', spot: 'Parque Entre Nubes', lat: 4.5497, lng: -74.1042 },
  { locality: 'Ciudad Bolívar', spot: 'Barrio Potosí', lat: 4.5426, lng: -74.1626 },
]
