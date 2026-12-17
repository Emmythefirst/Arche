//! Tests of a mandate as a whole: the account, the verifier and the three
//! policies together, with real signatures. Nothing here ships.
#![no_std]

#[cfg(test)]
extern crate std;

#[cfg(test)]
mod world;

#[cfg(test)]
mod tests;

#[cfg(test)]
mod approval_tests;

#[cfg(test)]
mod stop_tests;
