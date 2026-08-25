import * as Location from 'expo-location';
import { getCurrentCoordinates } from '../locationService';

// Mock the entire expo-location native module
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: {
    Balanced: 'balanced_accuracy',
  },
}));

describe('LocationService - getCurrentCoordinates', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return coordinates when permission is already granted', async () => {
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'granted',
    });
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
      coords: {
        latitude: 32.0853,
        longitude: 34.7818,
      },
    });

    const result = await getCurrentCoordinates();
    expect(result).toEqual({ latitude: 32.0853, longitude: 34.7818 });
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(Location.getCurrentPositionAsync).toHaveBeenCalledWith({
      accuracy: 'balanced_accuracy',
      timeout: 5000,
    });
  });

  it('should request permissions and return coordinates when first requested and granted', async () => {
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'undetermined',
    });
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'granted',
    });
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
      coords: {
        latitude: 40.7128,
        longitude: -74.006,
      },
    });

    const result = await getCurrentCoordinates();
    expect(result).toEqual({ latitude: 40.7128, longitude: -74.006 });
    expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalled();
  });

  it('should return null gracefully when permission is denied', async () => {
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'undetermined',
    });
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'denied',
    });

    const result = await getCurrentCoordinates();
    expect(result).toBeNull();
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it('should return null gracefully when getCurrentPositionAsync throws an error', async () => {
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'granted',
    });
    (Location.getCurrentPositionAsync as jest.Mock).mockRejectedValue(
      new Error('GPS timeout or hardware sensor unavailable')
    );

    const result = await getCurrentCoordinates();
    expect(result).toBeNull();
  });
});
