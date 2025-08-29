// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @title MockPriceFeed (EUR por 1 ETH con 8 decimales)
/// @dev Ejemplo simple estilo Chainlink: decimals() y latestAnswer()
contract MockPriceFeed {
    int256 private rate; // EUR/ETH * 1e8 (p.ej., 3000e8 = 300000000000)
    uint8 public constant DECIMALS = 8;

    event RateUpdated(int256 newRate);

    constructor(int256 initialRate) {
        require(initialRate > 0, "rate must be > 0");
        rate = initialRate;
    }

    function decimals() external pure returns (uint8) {
        return DECIMALS;
    }

    function latestAnswer() external view returns (int256) {
        return rate;
    }

    function setRate(int256 newRate) external {
        require(newRate > 0, "rate must be > 0");
        rate = newRate;
        emit RateUpdated(newRate);
    }
}
