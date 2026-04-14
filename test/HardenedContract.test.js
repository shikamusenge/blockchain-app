const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

const DOMAIN_NAME    = "GlobalVultHardened";
const DOMAIN_VERSION = "1";

async function buildWithdrawalSignature(signer, contract, recipient, amount, nonce, deadline) {
  const domain = {
    name:              DOMAIN_NAME,
    version:           DOMAIN_VERSION,
    chainId:           (await ethers.provider.getNetwork()).chainId,
    verifyingContract: await contract.getAddress(),
  };
  const types = {
    Withdrawal: [
      { name: "recipient", type: "address"  },
      { name: "amount",    type: "uint256"  },
      { name: "nonce",     type: "uint256"  },
      { name: "deadline",  type: "uint256"  },
    ],
  };
  const value = { recipient, amount, nonce, deadline };
  return signer.signTypedData(domain, types, value);
}

describe("HardenedContract", function () {
  let vault;
  let admin, guardian, operator, user, attacker;

  beforeEach(async function () {
    [admin, guardian, operator, user, attacker] = await ethers.getSigners();

    const HardenedContract = await ethers.getContractFactory("HardenedContract");
    vault = await HardenedContract.deploy(admin.address, guardian.address);
    await vault.waitForDeployment();

    // Grant operator role to operator signer
    const OPERATOR_ROLE = await vault.OPERATOR_ROLE();
    await vault.connect(admin).grantRole(OPERATOR_ROLE, operator.address);
  });

  // ─── Deployment ──────────────────────────────────────────────────────────────
  describe("Deployment", function () {
    it("Should set the admin role correctly", async function () {
      const adminRole = await vault.DEFAULT_ADMIN_ROLE();
      expect(await vault.hasRole(adminRole, admin.address)).to.be.true;
    });

    it("Should set the guardian role correctly", async function () {
      const guardianRole = await vault.GUARDIAN_ROLE();
      expect(await vault.hasRole(guardianRole, guardian.address)).to.be.true;
    });

    it("Should revert deployment with zero admin address", async function () {
      const HardenedContract = await ethers.getContractFactory("HardenedContract");
      await expect(
        HardenedContract.deploy(ethers.ZeroAddress, guardian.address)
      ).to.be.revertedWithCustomError(vault, "ZeroAddress");
    });

    it("Should revert deployment with zero guardian address", async function () {
      const HardenedContract = await ethers.getContractFactory("HardenedContract");
      await expect(
        HardenedContract.deploy(admin.address, ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(vault, "ZeroAddress");
    });
  });

  // ─── Deposit ─────────────────────────────────────────────────────────────────
  describe("Deposit", function () {
    it("Should accept ETH via deposit()", async function () {
      const amount = ethers.parseEther("1");
      await expect(vault.connect(user).deposit({ value: amount }))
        .to.emit(vault, "Deposited")
        .withArgs(user.address, amount);
      expect(await vault.balanceOf(user.address)).to.equal(amount);
    });

    it("Should accept ETH via direct send (receive)", async function () {
      const amount = ethers.parseEther("0.5");
      await user.sendTransaction({ to: await vault.getAddress(), value: amount });
      expect(await vault.balanceOf(user.address)).to.equal(amount);
    });

    it("Should revert deposit of 0 ETH", async function () {
      await expect(
        vault.connect(user).deposit({ value: 0 })
      ).to.be.revertedWithCustomError(vault, "ZeroAmount");
    });

    it("Should revert deposit when paused", async function () {
      await vault.connect(guardian).pause();
      await expect(
        vault.connect(user).deposit({ value: ethers.parseEther("1") })
      ).to.be.revertedWithCustomError(vault, "EnforcedPause");
    });
  });

  // ─── Withdraw ────────────────────────────────────────────────────────────────
  describe("Withdraw (signed)", function () {
    const depositAmount = ethers.parseEther("10");

    beforeEach(async function () {
      await vault.connect(user).deposit({ value: depositAmount });
    });

    it("Should withdraw with valid operator signature", async function () {
      const amount   = ethers.parseEther("1");
      const nonce    = await vault.noncesOf(user.address);
      const deadline = BigInt(await time.latest()) + 3600n;

      const sig = await buildWithdrawalSignature(
        operator, vault, user.address, amount, nonce, deadline
      );

      const before = await ethers.provider.getBalance(user.address);
      const tx     = await vault.connect(user).withdraw(user.address, amount, deadline, sig);
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * tx.gasPrice;
      const after  = await ethers.provider.getBalance(user.address);

      expect(after).to.equal(before + amount - gasUsed);
    });

    it("Should withdraw with valid guardian signature", async function () {
      const amount   = ethers.parseEther("1");
      const nonce    = await vault.noncesOf(user.address);
      const deadline = BigInt(await time.latest()) + 3600n;

      const sig = await buildWithdrawalSignature(
        guardian, vault, user.address, amount, nonce, deadline
      );

      await expect(
        vault.connect(user).withdraw(user.address, amount, deadline, sig)
      ).to.emit(vault, "Withdrawn").withArgs(user.address, amount, nonce);
    });

    it("Should increment nonce after withdrawal", async function () {
      const amount   = ethers.parseEther("1");
      const nonce    = await vault.noncesOf(user.address);
      const deadline = BigInt(await time.latest()) + 3600n;

      const sig = await buildWithdrawalSignature(
        operator, vault, user.address, amount, nonce, deadline
      );
      await vault.connect(user).withdraw(user.address, amount, deadline, sig);
      expect(await vault.noncesOf(user.address)).to.equal(nonce + 1n);
    });

    it("Should revert expired signature", async function () {
      const amount   = ethers.parseEther("1");
      const nonce    = await vault.noncesOf(user.address);
      const deadline = BigInt(await time.latest()) - 1n; // already expired

      const sig = await buildWithdrawalSignature(
        operator, vault, user.address, amount, nonce, deadline
      );

      await expect(
        vault.connect(user).withdraw(user.address, amount, deadline, sig)
      ).to.be.revertedWithCustomError(vault, "DeadlineExpired");
    });

    it("Should revert replay attack (reused signature)", async function () {
      const amount   = ethers.parseEther("1");
      const nonce    = await vault.noncesOf(user.address);
      const deadline = BigInt(await time.latest()) + 3600n;

      const sig = await buildWithdrawalSignature(
        operator, vault, user.address, amount, nonce, deadline
      );
      await vault.connect(user).withdraw(user.address, amount, deadline, sig);

      // Second call with same sig should fail (nonce mismatch → invalid sig)
      await expect(
        vault.connect(user).withdraw(user.address, amount, deadline, sig)
      ).to.be.revertedWithCustomError(vault, "InvalidSignature");
    });

    it("Should revert with invalid (attacker) signature", async function () {
      const amount   = ethers.parseEther("1");
      const nonce    = await vault.noncesOf(user.address);
      const deadline = BigInt(await time.latest()) + 3600n;

      const sig = await buildWithdrawalSignature(
        attacker, vault, user.address, amount, nonce, deadline
      );

      await expect(
        vault.connect(user).withdraw(user.address, amount, deadline, sig)
      ).to.be.revertedWithCustomError(vault, "InvalidSignature");
    });

    it("Should revert withdrawal exceeding MAX_WITHDRAWAL_PER_TX (100 ETH)", async function () {
      // Top-up vault so balance is sufficient
      await vault.connect(user).deposit({ value: ethers.parseEther("90") });
      const amount   = ethers.parseEther("101");
      const nonce    = await vault.noncesOf(user.address);
      const deadline = BigInt(await time.latest()) + 3600n;

      const sig = await buildWithdrawalSignature(
        operator, vault, user.address, amount, nonce, deadline
      );

      await expect(
        vault.connect(user).withdraw(user.address, amount, deadline, sig)
      ).to.be.revertedWithCustomError(vault, "ExceedsMaxWithdrawal");
    });

    it("Should revert withdrawal with insufficient balance", async function () {
      const amount   = depositAmount + 1n;
      const nonce    = await vault.noncesOf(user.address);
      const deadline = BigInt(await time.latest()) + 3600n;

      const sig = await buildWithdrawalSignature(
        operator, vault, user.address, amount, nonce, deadline
      );

      await expect(
        vault.connect(user).withdraw(user.address, amount, deadline, sig)
      ).to.be.revertedWithCustomError(vault, "InsufficientBalance");
    });

    it("Should revert withdrawal to zero address", async function () {
      const amount   = ethers.parseEther("1");
      const nonce    = await vault.noncesOf(user.address);
      const deadline = BigInt(await time.latest()) + 3600n;

      const sig = await buildWithdrawalSignature(
        operator, vault, ethers.ZeroAddress, amount, nonce, deadline
      );

      await expect(
        vault.connect(user).withdraw(ethers.ZeroAddress, amount, deadline, sig)
      ).to.be.revertedWithCustomError(vault, "ZeroAddress");
    });

    it("Should revert when paused", async function () {
      const amount   = ethers.parseEther("1");
      const nonce    = await vault.noncesOf(user.address);
      const deadline = BigInt(await time.latest()) + 3600n;

      const sig = await buildWithdrawalSignature(
        operator, vault, user.address, amount, nonce, deadline
      );

      await vault.connect(guardian).pause();

      await expect(
        vault.connect(user).withdraw(user.address, amount, deadline, sig)
      ).to.be.revertedWithCustomError(vault, "EnforcedPause");
    });
  });

  // ─── Rate Limiting ────────────────────────────────────────────────────────────
  describe("Rate Limiting", function () {
    it("Should revert when daily limit (500 ETH) is exceeded", async function () {
      // Deposit 501 ETH so balance doesn't block us before rate limit kicks in
      await vault.connect(user).deposit({ value: ethers.parseEther("100") });
      await vault.connect(user).deposit({ value: ethers.parseEther("401") });

      const deadline = BigInt(await time.latest()) + 3600n;
      let nonce = await vault.noncesOf(user.address);

      // Withdraw 100 ETH x 5 = 500 ETH  (hits limit exactly on 5th)
      for (let i = 0; i < 5; i++) {
        const sig = await buildWithdrawalSignature(
          operator, vault, user.address, ethers.parseEther("100"), nonce, deadline
        );
        await vault.connect(user).withdraw(user.address, ethers.parseEther("100"), deadline, sig);
        nonce++;
      }

      // 6th should fail
      const sig = await buildWithdrawalSignature(
        operator, vault, user.address, ethers.parseEther("1"), nonce, deadline
      );
      await expect(
        vault.connect(user).withdraw(user.address, ethers.parseEther("1"), deadline, sig)
      ).to.be.revertedWithCustomError(vault, "RateLimitReached");
    });

    it("Should reset rate limit after 1 day", async function () {
      await vault.connect(user).deposit({ value: ethers.parseEther("600") });

      const deadline1 = BigInt(await time.latest()) + 7200n;
      let nonce = await vault.noncesOf(user.address);

      // Drain 500 ETH
      for (let i = 0; i < 5; i++) {
        const sig = await buildWithdrawalSignature(
          operator, vault, user.address, ethers.parseEther("100"), nonce, deadline1
        );
        await vault.connect(user).withdraw(user.address, ethers.parseEther("100"), deadline1, sig);
        nonce++;
      }

      // Advance time by 1 day + 1 second
      await time.increase(86401);

      const deadline2 = BigInt(await time.latest()) + 3600n;
      const sig = await buildWithdrawalSignature(
        operator, vault, user.address, ethers.parseEther("1"), nonce, deadline2
      );
      await expect(
        vault.connect(user).withdraw(user.address, ethers.parseEther("1"), deadline2, sig)
      ).to.emit(vault, "Withdrawn");
    });
  });

  // ─── Pause / Unpause ─────────────────────────────────────────────────────────
  describe("Pause / Unpause", function () {
    it("Guardian can pause", async function () {
      await vault.connect(guardian).pause();
      expect(await vault.paused()).to.be.true;
    });

    it("Non-guardian cannot pause", async function () {
      await expect(vault.connect(attacker).pause()).to.be.reverted;
    });

    it("Admin can unpause", async function () {
      await vault.connect(guardian).pause();
      await vault.connect(admin).unpause();
      expect(await vault.paused()).to.be.false;
    });

    it("Non-admin cannot unpause", async function () {
      await vault.connect(guardian).pause();
      await expect(vault.connect(attacker).unpause()).to.be.reverted;
    });
  });

  // ─── Emergency Withdraw ───────────────────────────────────────────────────────
  describe("Emergency Withdrawal", function () {
    it("Guardian can emergencyWithdraw when paused", async function () {
      const depositAmount = ethers.parseEther("5");
      await vault.connect(user).deposit({ value: depositAmount });

      await vault.connect(guardian).pause();

      const before = await ethers.provider.getBalance(guardian.address);
      const tx     = await vault.connect(guardian).emergencyWithdraw(guardian.address);
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * tx.gasPrice;
      const after  = await ethers.provider.getBalance(guardian.address);

      expect(after).to.equal(before + depositAmount - gasUsed);
      expect(await ethers.provider.getBalance(await vault.getAddress())).to.equal(0n);
    });

    it("Should revert emergencyWithdraw when not paused", async function () {
      await vault.connect(user).deposit({ value: ethers.parseEther("1") });
      await expect(
        vault.connect(guardian).emergencyWithdraw(guardian.address)
      ).to.be.revertedWithCustomError(vault, "ExpectedPause");
    });

    it("Should revert emergencyWithdraw for non-guardian", async function () {
      await vault.connect(guardian).pause();
      await expect(
        vault.connect(attacker).emergencyWithdraw(attacker.address)
      ).to.be.reverted;
    });

    it("Should revert emergencyWithdraw to zero address", async function () {
      await vault.connect(guardian).pause();
      await expect(
        vault.connect(guardian).emergencyWithdraw(ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(vault, "ZeroAddress");
    });
  });

  // ─── Views ────────────────────────────────────────────────────────────────────
  describe("View functions", function () {
    it("balanceOf returns correct user balance", async function () {
      const amount = ethers.parseEther("3");
      await vault.connect(user).deposit({ value: amount });
      expect(await vault.balanceOf(user.address)).to.equal(amount);
    });

    it("noncesOf starts at 0 for new user", async function () {
      expect(await vault.noncesOf(user.address)).to.equal(0n);
    });

    it("remainingWindowAllowance returns full amount for fresh account", async function () {
      const RATE_LIMIT_MAX = ethers.parseEther("500");
      expect(await vault.remainingWindowAllowance(user.address)).to.equal(RATE_LIMIT_MAX);
    });

    it("domainSeparator returns a non-zero bytes32", async function () {
      const ds = await vault.domainSeparator();
      expect(ds).to.not.equal(ethers.ZeroHash);
    });
  });
});
