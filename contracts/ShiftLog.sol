// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// Kontrata ShiftLog - regjistron shkembimet e turneve te ShiftFlow
// Publikuar ne Polygon Amoy: 0xE4A69160b96cE90271f160FbFd2df881af1eaA93
contract ShiftLog {
    event ShiftExchanged(uint256 indexed shiftId, bytes32 fromUser, bytes32 toUser, uint256 timestamp);

    function recordExchange(uint256 shiftId, bytes32 fromUser, bytes32 toUser) external {
        emit ShiftExchanged(shiftId, fromUser, toUser, block.timestamp);
    }
}
