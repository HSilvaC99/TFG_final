// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "./Escrow.sol";

contract EscrowFactory {
    event EscrowCreated(
        address indexed escrowAddress,
        address indexed payer,
        address payee,
        address agent,
        uint256 amount
    );

    function createEscrow(
        address _payee,
        address _agent
    ) external payable returns (address) {
        require(msg.value > 0, "Amount must be greater than 0");
        require(_payee != address(0), "Invalid payee");
        require(_agent != address(0), "Invalid agent");

        // ✅ TRANSFIERE ETHER AL CONTRATO ESCROW
        Escrow escrow = new Escrow{value: msg.value}(
            msg.sender,
            _payee,
            _agent
        );

        emit EscrowCreated(
            address(escrow),
            msg.sender,
            _payee,
            _agent,
            msg.value
        );

        return address(escrow);
    }
}
