import { describe, expect, it, beforeEach } from "vitest";

// Mock Clarity contract testing framework
// In a real environment, you'd use @stacks/transactions and clarinet-js
class MockContract {
  private storage = new Map();
  private txSender = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
  private stacksBlockHeight = 1000;

  // Helper methods for testing
  setTxSender(address: string) {
    this.txSender = address;
  }

  getStacksBlockHeight() {
    return this.stacksBlockHeight;
  }

  incrementBlockHeight() {
    this.stacksBlockHeight++;
  }

  // Mock contract state
  private nextDriverId = 1;
  private nextRiderId = 1;
  private nextRideId = 1;
  private nextDisputeId = 1;
  private platformTreasury = 0;

  // Storage maps
  private drivers = new Map();
  private riders = new Map();
  private rides = new Map();
  private driverWallets = new Map();
  private riderWallets = new Map();
  private rideEscrows = new Map();
  private driverLocations = new Map();
  private disputes = new Map();
  private driverRatings = new Map();
  private riderRatings = new Map();

  // Constants
  private readonly DRIVER_STATUS_OFFLINE = 0;
  private readonly DRIVER_STATUS_AVAILABLE = 1;
  private readonly DRIVER_STATUS_BUSY = 2;
  private readonly DRIVER_STATUS_SUSPENDED = 3;

  private readonly RIDE_STATUS_REQUESTED = 0;
  private readonly RIDE_STATUS_ACCEPTED = 1;
  private readonly RIDE_STATUS_STARTED = 2;
  private readonly RIDE_STATUS_COMPLETED = 3;
  private readonly RIDE_STATUS_CANCELLED = 4;
  private readonly RIDE_STATUS_DISPUTED = 5;

  private readonly PLATFORM_FEE_BASIS_POINTS = 500;
  private readonly BASIS_POINTS_DIVISOR = 10000;

  // Error codes
  private readonly ERR_UNAUTHORIZED = 100;
  private readonly ERR_DRIVER_NOT_FOUND = 101;
  private readonly ERR_RIDER_NOT_FOUND = 102;
  private readonly ERR_INVALID_AMOUNT = 103;
  private readonly ERR_INSUFFICIENT_BALANCE = 104;
  private readonly ERR_RIDE_NOT_FOUND = 105;
  private readonly ERR_RIDE_NOT_AVAILABLE = 106;
  private readonly ERR_RIDE_ALREADY_ACCEPTED = 107;
  private readonly ERR_INVALID_STATUS = 108;
  private readonly ERR_DRIVER_NOT_AVAILABLE = 109;
  private readonly ERR_ALREADY_REGISTERED = 110;
  private readonly ERR_INVALID_RATING = 111;

  // Read-only functions
  getDriver(driverId: number) {
    return this.drivers.get(driverId) || null;
  }

  getDriverByWallet(wallet: string) {
    const driverData = this.driverWallets.get(wallet);
    if (!driverData) return null;
    return this.getDriver(driverData.driverId);
  }

  getRider(riderId: number) {
    return this.riders.get(riderId) || null;
  }

  getRiderByWallet(wallet: string) {
    const riderData = this.riderWallets.get(wallet);
    if (!riderData) return null;
    return this.getRider(riderData.riderId);
  }

  getRide(rideId: number) {
    return this.rides.get(rideId) || null;
  }

  getRideEscrow(rideId: number) {
    return this.rideEscrows.get(rideId) || null;
  }

  calculatePlatformFee(amount: number) {
    return Math.floor((amount * this.PLATFORM_FEE_BASIS_POINTS) / this.BASIS_POINTS_DIVISOR);
  }

  getPlatformTreasury() {
    return this.platformTreasury;
  }

  isDriverAvailable(driverId: number) {
    const driver = this.getDriver(driverId);
    return driver && driver.status === this.DRIVER_STATUS_AVAILABLE;
  }

  // Public functions
  registerDriver(name: string, vehicleType: string, licensePlate: string, phone: string) {
    if (this.driverWallets.has(this.txSender)) {
      throw new Error(`Error ${this.ERR_ALREADY_REGISTERED}: Already registered`);
    }

    const driverId = this.nextDriverId++;
    const driver = {
      walletAddress: this.txSender,
      name,
      vehicleType,
      licensePlate,
      phone,
      status: this.DRIVER_STATUS_OFFLINE,
      rating: 500, // 5.0 rating
      totalRides: 0,
      earnings: 0,
      createdAt: this.stacksBlockHeight,
      isVerified: false
    };

    this.drivers.set(driverId, driver);
    this.driverWallets.set(this.txSender, { driverId });

    return { success: true, value: driverId };
  }

  registerRider(name: string, phone: string) {
    if (this.riderWallets.has(this.txSender)) {
      throw new Error(`Error ${this.ERR_ALREADY_REGISTERED}: Already registered`);
    }

    const riderId = this.nextRiderId++;
    const rider = {
      walletAddress: this.txSender,
      name,
      phone,
      rating: 500, // 5.0 rating
      totalRides: 0,
      createdAt: this.stacksBlockHeight
    };

    this.riders.set(riderId, rider);
    this.riderWallets.set(this.txSender, { riderId });

    return { success: true, value: riderId };
  }

  updateDriverStatus(newStatus: number) {
    const driverWallet = this.driverWallets.get(this.txSender);
    if (!driverWallet) {
      throw new Error(`Error ${this.ERR_DRIVER_NOT_FOUND}: Driver not found`);
    }

    if (newStatus > this.DRIVER_STATUS_SUSPENDED) {
      throw new Error(`Error ${this.ERR_INVALID_STATUS}: Invalid status`);
    }

    const driver = this.drivers.get(driverWallet.driverId);
    driver.status = newStatus;
    this.drivers.set(driverWallet.driverId, driver);

    return { success: true, value: true };
  }

  requestRide(pickupLocation: string, destination: string, distance: number, estimatedFare: number) {
    const riderWallet = this.riderWallets.get(this.txSender);
    if (!riderWallet) {
      throw new Error(`Error ${this.ERR_RIDER_NOT_FOUND}: Rider not found`);
    }

    if (estimatedFare <= 0) {
      throw new Error(`Error ${this.ERR_INVALID_AMOUNT}: Invalid amount`);
    }

    const rideId = this.nextRideId++;
    const ride = {
      riderId: riderWallet.riderId,
      driverId: null,
      pickupLocation,
      destination,
      distance,
      estimatedFare,
      actualFare: 0,
      status: this.RIDE_STATUS_REQUESTED,
      requestedAt: this.stacksBlockHeight,
      acceptedAt: null,
      startedAt: null,
      completedAt: null,
      riderRating: null,
      driverRating: null,
      notes: ""
    };

    this.rides.set(rideId, ride);

    // Create escrow
    const escrow = {
      amount: estimatedFare,
      depositedAt: this.stacksBlockHeight,
      released: false
    };
    this.rideEscrows.set(rideId, escrow);

    return { success: true, value: rideId };
  }

  acceptRide(rideId: number) {
    const ride = this.getRide(rideId);
    if (!ride) {
      throw new Error(`Error ${this.ERR_RIDE_NOT_FOUND}: Ride not found`);
    }

    const driverWallet = this.driverWallets.get(this.txSender);
    if (!driverWallet) {
      throw new Error(`Error ${this.ERR_DRIVER_NOT_FOUND}: Driver not found`);
    }

    const driver = this.getDriver(driverWallet.driverId);
    if (!driver) {
      throw new Error(`Error ${this.ERR_DRIVER_NOT_FOUND}: Driver not found`);
    }

    if (ride.status !== this.RIDE_STATUS_REQUESTED) {
      throw new Error(`Error ${this.ERR_RIDE_NOT_AVAILABLE}: Ride not available`);
    }

    if (driver.status !== this.DRIVER_STATUS_AVAILABLE) {
      throw new Error(`Error ${this.ERR_DRIVER_NOT_AVAILABLE}: Driver not available`);
    }

    if (!driver.isVerified) {
      throw new Error(`Error ${this.ERR_UNAUTHORIZED}: Driver not verified`);
    }

    // Update ride
    ride.driverId = driverWallet.driverId;
    ride.status = this.RIDE_STATUS_ACCEPTED;
    ride.acceptedAt = this.stacksBlockHeight;
    this.rides.set(rideId, ride);

    // Update driver status
    driver.status = this.DRIVER_STATUS_BUSY;
    this.drivers.set(driverWallet.driverId, driver);

    return { success: true, value: true };
  }

  startRide(rideId: number) {
    const ride = this.getRide(rideId);
    if (!ride) {
      throw new Error(`Error ${this.ERR_RIDE_NOT_FOUND}: Ride not found`);
    }

    const driverWallet = this.driverWallets.get(this.txSender);
    if (!driverWallet) {
      throw new Error(`Error ${this.ERR_DRIVER_NOT_FOUND}: Driver not found`);
    }

    if (ride.status !== this.RIDE_STATUS_ACCEPTED) {
      throw new Error(`Error ${this.ERR_INVALID_STATUS}: Invalid status`);
    }

    if (ride.driverId !== driverWallet.driverId) {
      throw new Error(`Error ${this.ERR_UNAUTHORIZED}: Unauthorized`);
    }

    ride.status = this.RIDE_STATUS_STARTED;
    ride.startedAt = this.stacksBlockHeight;
    this.rides.set(rideId, ride);

    return { success: true, value: true };
  }

  completeRide(rideId: number, actualFare: number) {
    const ride = this.getRide(rideId);
    if (!ride) {
      throw new Error(`Error ${this.ERR_RIDE_NOT_FOUND}: Ride not found`);
    }

    const driverWallet = this.driverWallets.get(this.txSender);
    if (!driverWallet) {
      throw new Error(`Error ${this.ERR_DRIVER_NOT_FOUND}: Driver not found`);
    }

    const driver = this.getDriver(driverWallet.driverId);
    if (!driver) {
      throw new Error(`Error ${this.ERR_DRIVER_NOT_FOUND}: Driver not found`);
    }

    const escrow = this.getRideEscrow(rideId);
    if (!escrow) {
      throw new Error(`Error ${this.ERR_RIDE_NOT_FOUND}: Ride escrow not found`);
    }

    if (ride.status !== this.RIDE_STATUS_STARTED) {
      throw new Error(`Error ${this.ERR_INVALID_STATUS}: Invalid status`);
    }

    if (ride.driverId !== driverWallet.driverId) {
      throw new Error(`Error ${this.ERR_UNAUTHORIZED}: Unauthorized`);
    }

    if (actualFare <= 0) {
      throw new Error(`Error ${this.ERR_INVALID_AMOUNT}: Invalid amount`);
    }

    if (escrow.released) {
      throw new Error(`Error ${this.ERR_RIDE_NOT_AVAILABLE}: Escrow already released`);
    }

    const platformFee = this.calculatePlatformFee(actualFare);
    const driverPayment = actualFare - platformFee;

    // Update ride
    ride.actualFare = actualFare;
    ride.status = this.RIDE_STATUS_COMPLETED;
    ride.completedAt = this.stacksBlockHeight;
    this.rides.set(rideId, ride);

    // Update platform treasury
    this.platformTreasury += platformFee;

    // Mark escrow as released
    escrow.released = true;
    this.rideEscrows.set(rideId, escrow);

    // Update driver stats
    driver.status = this.DRIVER_STATUS_AVAILABLE;
    driver.totalRides += 1;
    driver.earnings += driverPayment;
    this.drivers.set(driverWallet.driverId, driver);

    return { success: true, value: true };
  }

  rateDriver(rideId: number, rating: number, comment: string) {
    const ride = this.getRide(rideId);
    if (!ride) {
      throw new Error(`Error ${this.ERR_RIDE_NOT_FOUND}: Ride not found`);
    }

    const riderWallet = this.riderWallets.get(this.txSender);
    if (!riderWallet) {
      throw new Error(`Error ${this.ERR_RIDER_NOT_FOUND}: Rider not found`);
    }

    if (ride.status !== this.RIDE_STATUS_COMPLETED) {
      throw new Error(`Error ${this.ERR_INVALID_STATUS}: Invalid status`);
    }

    if (ride.riderId !== riderWallet.riderId) {
      throw new Error(`Error ${this.ERR_UNAUTHORIZED}: Unauthorized`);
    }

    if (rating < 100 || rating > 500) {
      throw new Error(`Error ${this.ERR_INVALID_RATING}: Invalid rating`);
    }

    ride.driverRating = rating;
    this.rides.set(rideId, ride);

    // Store detailed rating
    const ratingKey = `${ride.driverId}-${rideId}`;
    this.driverRatings.set(ratingKey, {
      rating,
      comment,
      createdAt: this.stacksBlockHeight
    });

    return { success: true, value: true };
  }

  verifyDriver(driverId: number) {
    const driver = this.getDriver(driverId);
    if (!driver) {
      throw new Error(`Error ${this.ERR_DRIVER_NOT_FOUND}: Driver not found`);
    }

    // In a real contract, this would check if tx-sender is CONTRACT_OWNER
    driver.isVerified = true;
    this.drivers.set(driverId, driver);

    return { success: true, value: true };
  }
}

describe("Decentralized Gig Platform", () => {
  let contract: MockContract;
  const driverWallet = "ST1DRIVER123456789ABCDEFGHIJKLMNOPQRSTUVWX";
  const riderWallet = "ST1RIDER123456789ABCDEFGHIJKLMNOPQRSTUVWXY";
  const contractOwner = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";

  beforeEach(() => {
    contract = new MockContract();
  });

  describe("Driver Registration", () => {
    it("should register a new driver successfully", () => {
      contract.setTxSender(driverWallet);
      
      const result = contract.registerDriver(
        "John Doe",
        "Sedan",
        "ABC123",
        "+1234567890"
      );

      expect(result.success).toBe(true);
      expect(result.value).toBe(1);

      const driver = contract.getDriverByWallet(driverWallet);
      expect(driver).toBeTruthy();
      expect(driver.name).toBe("John Doe");
      expect(driver.vehicleType).toBe("Sedan");
      expect(driver.rating).toBe(500); // 5.0 rating
      expect(driver.isVerified).toBe(false);
    });

    it("should prevent duplicate driver registration", () => {
      contract.setTxSender(driverWallet);
      
      contract.registerDriver("John Doe", "Sedan", "ABC123", "+1234567890");
      
      expect(() => {
        contract.registerDriver("Jane Doe", "SUV", "XYZ789", "+0987654321");
      }).toThrow("Error 110: Already registered");
    });

    it("should update driver status", () => {
      contract.setTxSender(driverWallet);
      contract.registerDriver("John Doe", "Sedan", "ABC123", "+1234567890");
      
      const result = contract.updateDriverStatus(1); // AVAILABLE
      
      expect(result.success).toBe(true);
      const driver = contract.getDriverByWallet(driverWallet);
      expect(driver.status).toBe(1);
    });
  });

  describe("Rider Registration", () => {
    it("should register a new rider successfully", () => {
      contract.setTxSender(riderWallet);
      
      const result = contract.registerRider("Alice Smith", "+1111111111");

      expect(result.success).toBe(true);
      expect(result.value).toBe(1);

      const rider = contract.getRiderByWallet(riderWallet);
      expect(rider).toBeTruthy();
      expect(rider.name).toBe("Alice Smith");
      expect(rider.rating).toBe(500);
    });

    it("should prevent duplicate rider registration", () => {
      contract.setTxSender(riderWallet);
      
      contract.registerRider("Alice Smith", "+1111111111");
      
      expect(() => {
        contract.registerRider("Bob Johnson", "+2222222222");
      }).toThrow("Error 110: Already registered");
    });
  });

  describe("Ride Flow", () => {
    beforeEach(() => {
      // Register driver
      contract.setTxSender(driverWallet);
      contract.registerDriver("John Doe", "Sedan", "ABC123", "+1234567890");
      contract.updateDriverStatus(1); // AVAILABLE
      contract.verifyDriver(1); // Verify driver

      // Register rider
      contract.setTxSender(riderWallet);
      contract.registerRider("Alice Smith", "+1111111111");
    });

    it("should request a ride successfully", () => {
      contract.setTxSender(riderWallet);
      
      const result = contract.requestRide(
        "123 Main St",
        "456 Oak Ave",
        5000, // 5km in meters
        1000000 // 10 STX in microSTX
      );

      expect(result.success).toBe(true);
      expect(result.value).toBe(1);

      const ride = contract.getRide(1);
      expect(ride).toBeTruthy();
      expect(ride.pickupLocation).toBe("123 Main St");
      expect(ride.status).toBe(0); // REQUESTED

      const escrow = contract.getRideEscrow(1);
      expect(escrow).toBeTruthy();
      expect(escrow.amount).toBe(1000000);
      expect(escrow.released).toBe(false);
    });

    it("should accept a ride successfully", () => {
      // Request ride as rider
      contract.setTxSender(riderWallet);
      contract.requestRide("123 Main St", "456 Oak Ave", 5000, 1000000);

      // Accept ride as driver
      contract.setTxSender(driverWallet);
      const result = contract.acceptRide(1);

      expect(result.success).toBe(true);

      const ride = contract.getRide(1);
      expect(ride.status).toBe(1); // ACCEPTED
      expect(ride.driverId).toBe(1);
      expect(ride.acceptedAt).toBeTruthy();

      const driver = contract.getDriver(1);
      expect(driver.status).toBe(2); // BUSY
    });

    it("should start a ride successfully", () => {
      // Setup ride
      contract.setTxSender(riderWallet);
      contract.requestRide("123 Main St", "456 Oak Ave", 5000, 1000000);
      
      contract.setTxSender(driverWallet);
      contract.acceptRide(1);

      const result = contract.startRide(1);

      expect(result.success).toBe(true);

      const ride = contract.getRide(1);
      expect(ride.status).toBe(2); // STARTED
      expect(ride.startedAt).toBeTruthy();
    });

    it("should complete a ride successfully", () => {
      // Setup complete ride flow
      contract.setTxSender(riderWallet);
      contract.requestRide("123 Main St", "456 Oak Ave", 5000, 1000000);
      
      contract.setTxSender(driverWallet);
      contract.acceptRide(1);
      contract.startRide(1);

      const actualFare = 800000; // 8 STX
      const result = contract.completeRide(1, actualFare);

      expect(result.success).toBe(true);

      const ride = contract.getRide(1);
      expect(ride.status).toBe(3); // COMPLETED
      expect(ride.actualFare).toBe(actualFare);
      expect(ride.completedAt).toBeTruthy();

      const platformFee = contract.calculatePlatformFee(actualFare);
      expect(contract.getPlatformTreasury()).toBe(platformFee);

      const driver = contract.getDriver(1);
      expect(driver.status).toBe(1); // AVAILABLE again
      expect(driver.totalRides).toBe(1);
      expect(driver.earnings).toBe(actualFare - platformFee);

      const escrow = contract.getRideEscrow(1);
      expect(escrow.released).toBe(true);
    });

    it("should rate driver successfully", () => {
      // Complete ride flow
      contract.setTxSender(riderWallet);
      contract.requestRide("123 Main St", "456 Oak Ave", 5000, 1000000);
      
      contract.setTxSender(driverWallet);
      contract.acceptRide(1);
      contract.startRide(1);
      contract.completeRide(1, 800000);

      // Rate driver
      contract.setTxSender(riderWallet);
      const result = contract.rateDriver(1, 450, "Great service!");

      expect(result.success).toBe(true);

      const ride = contract.getRide(1);
      expect(ride.driverRating).toBe(450);
    });
  });

  describe("Error Handling", () => {
    it("should reject ride request with invalid amount", () => {
      contract.setTxSender(riderWallet);
      contract.registerRider("Alice Smith", "+1111111111");

      expect(() => {
        contract.requestRide("123 Main St", "456 Oak Ave", 5000, 0);
      }).toThrow("Error 103: Invalid amount");
    });

    it("should reject ride acceptance by unverified driver", () => {
      // Register unverified driver
      contract.setTxSender(driverWallet);
      contract.registerDriver("John Doe", "Sedan", "ABC123", "+1234567890");
      contract.updateDriverStatus(1); // AVAILABLE but not verified

      // Request ride
      contract.setTxSender(riderWallet);
      contract.registerRider("Alice Smith", "+1111111111");
      contract.requestRide("123 Main St", "456 Oak Ave", 5000, 1000000);

      // Try to accept ride
      contract.setTxSender(driverWallet);
      expect(() => {
        contract.acceptRide(1);
      }).toThrow("Error 100: Driver not verified");
    });

    it("should reject invalid rating", () => {
      // Setup completed ride
      contract.setTxSender(driverWallet);
      contract.registerDriver("John Doe", "Sedan", "ABC123", "+1234567890");
      contract.updateDriverStatus(1);
      contract.verifyDriver(1);

      contract.setTxSender(riderWallet);
      contract.registerRider("Alice Smith", "+1111111111");
      contract.requestRide("123 Main St", "456 Oak Ave", 5000, 1000000);

      contract.setTxSender(driverWallet);
      contract.acceptRide(1);
      contract.startRide(1);
      contract.completeRide(1, 800000);

      // Try invalid rating
      contract.setTxSender(riderWallet);
      expect(() => {
        contract.rateDriver(1, 600, "Invalid rating"); // > 500
      }).toThrow("Error 111: Invalid rating");
    });
  });

  describe("Platform Economics", () => {
    it("should calculate platform fee correctly", () => {
      const amount = 1000000; // 10 STX
      const fee = contract.calculatePlatformFee(amount);
      const expectedFee = Math.floor((amount * 500) / 10000); // 5%
      
      expect(fee).toBe(expectedFee);
      expect(fee).toBe(50000); // 0.5 STX
    });

    it("should accumulate platform treasury from completed rides", () => {
      // Setup and complete a ride
      contract.setTxSender(driverWallet);
      contract.registerDriver("John Doe", "Sedan", "ABC123", "+1234567890");
      contract.updateDriverStatus(1);
      contract.verifyDriver(1);

      contract.setTxSender(riderWallet);
      contract.registerRider("Alice Smith", "+1111111111");
      contract.requestRide("123 Main St", "456 Oak Ave", 5000, 1000000);

      contract.setTxSender(driverWallet);
      contract.acceptRide(1);
      contract.startRide(1);
      contract.completeRide(1, 800000);

      const expectedFee = contract.calculatePlatformFee(800000);
      expect(contract.getPlatformTreasury()).toBe(expectedFee);
    });
  });

  describe("Driver Availability", () => {
    it("should check driver availability correctly", () => {
      contract.setTxSender(driverWallet);
      contract.registerDriver("John Doe", "Sedan", "ABC123", "+1234567890");
      
      // Initially offline
      expect(contract.isDriverAvailable(1)).toBe(false);
      
      // Set to available
      contract.updateDriverStatus(1);
      expect(contract.isDriverAvailable(1)).toBe(true);
      
      // Set to busy
      contract.updateDriverStatus(2);
      expect(contract.isDriverAvailable(1)).toBe(false);
    });
  });
});